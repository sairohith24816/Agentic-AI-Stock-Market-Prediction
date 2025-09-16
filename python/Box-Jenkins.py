import pymongo
import itertools
import numpy as np
import pandas as pd
import statsmodels.api as sm
from statsmodels.tsa.stattools import adfuller
from statsmodels.tsa.seasonal import seasonal_decompose
from sklearn.model_selection import TimeSeriesSplit
import seaborn as sns
import matplotlib.pyplot as plt
import matplotlib.dates as mdates
import warnings
from statsmodels.tsa.arima.model import ARIMA
from datetime import datetime, timedelta
from matplotlib.pyplot import figure
from statsmodels.graphics.tsaplots import plot_acf, plot_pacf
from statsmodels.tools.sm_exceptions import ConvergenceWarning
from statsmodels.stats.diagnostic import acorr_ljungbox
from scipy import stats

sns.set_style('whitegrid')
sns.set_context('talk')

import warnings

def fxn():
    warnings.warn("deprecated", DeprecationWarning)

with warnings.catch_warnings():
    warnings.simplefilter("ignore")
    fxn()

# Connect to MongoDB
client = pymongo.MongoClient("mongodb://localhost:27017/")
db = client["stocks"]

def plot_rolling_stats(ts):
        figure(num=None, figsize=(18, 7), dpi=80, linewidth=5)
        rolling_mean = ts.rolling(window=24,center=False).mean()
        rolling_std = ts.rolling(window=24,center=False).std()

        #Plot rolling statistics:
        orig = plt.plot(ts, color='c',label='Original')
        mean = plt.plot(rolling_mean, color='red', label='Rolling Mean')
        std = plt.plot(rolling_std, color='black', label = 'Rolling Std')
        
        plt.legend(loc='best')
        plt.title('Rolling Mean & Standard Deviation')
        plt.show(block=False)

def ad_fuller_test(ts):
    dftest = adfuller(ts, autolag='AIC')
      
    dfoutput = pd.Series(dftest[0:4], index=['Test Statistic', 'p-value','#Lags Used','Number of Observations Used'])
    for key,value in dftest[4].items():
        dfoutput['Critical Value (%s)'%key] = value
    
    # Return the test result for decision making
    return dftest[1] < 0.05  # True if stationary

def check_residuals(model_fit, series_name=""):
    """Check model residuals for adequacy"""
    residuals = model_fit.resid
    
    # Ljung-Box test for autocorrelation in residuals
    lb_test = acorr_ljungbox(residuals, lags=10, return_df=True)
    autocorr_pvalue = lb_test['lb_pvalue'].iloc[-1]
    
    # Normality test
    _, normality_pvalue = stats.jarque_bera(residuals)
    
    print(f"{series_name} - Residual Tests:")
    print(f"  Autocorrelation (Ljung-Box p-value): {autocorr_pvalue:.4f}")
    print(f"  Normality (Jarque-Bera p-value): {normality_pvalue:.4f}")
    
    return autocorr_pvalue > 0.05 and normality_pvalue > 0.05

def generate_predictions(train_data, test, ticker, params, use_log=True):
    
    p=params['order'][0]
    d=params['order'][1]
    q=params['order'][2]
    P=params['seasonal_order'][0]
    D=params['seasonal_order'][1]
    Q=params['seasonal_order'][2]
    m=params['seasonal_order'][3]
    
    # Use the same data transformation as used in parameter selection
    if use_log:
        train_series = np.log(train_data['close'])
    else:
        train_series = train_data['close']
    
    model = ARIMA(train_series, order=(p, d, q), freq='D', seasonal_order=(P, D, Q, m))

    with warnings.catch_warnings():
        warnings.simplefilter("ignore", ConvergenceWarning)
        model_fit = model.fit()
        
        # Check model adequacy
        is_adequate = check_residuals(model_fit, ticker)
        if not is_adequate:
            print(f"Warning: Model for {ticker} may not be adequate based on residual tests")
    
    pred = model_fit.forecast(steps=test.shape[0])
    
    # Transform back if log was used
    if use_log:
        pred = np.exp(pred)
    
    # Calculate MSE for model evaluation
    from sklearn.metrics import mean_squared_error
    actual_prices = test['close'].values
    mse = mean_squared_error(actual_prices, pred)
    
    pred_documents = []
    for date, close_pred in zip(test.index, pred):
        pred_doc = {
            'index': date.strftime("%Y-%m-%d"),  # Convert datetime to string
            'close': close_pred,
            'ticker': ticker,
            'MSE': mse
        }
        pred_documents.append(pred_doc)
    return pred_documents    

def auto_arima(param_max=2, series=pd.Series(), seasonal_param_max=1, m=7, verbose=True):
    # Expanded parameter search space
    p = q = range(0, param_max+1)
    
    # Test for optimal differencing
    # Check if series is stationary
    is_stationary = ad_fuller_test(series)
    if is_stationary:
        d_values = [0]
    else:
        # Test different levels of differencing
        d_values = [1]
        diff_series = series.diff().dropna()
        if not ad_fuller_test(diff_series):
            d_values = [1, 2]  # Try second order differencing if needed
    
    # Define the seasonal P, D, and Q parameters to take any value between 0 and seasonal_param_max
    P  = range(0, seasonal_param_max+1)
    Q  = range(0, seasonal_param_max+1)
    D = 1
    
    print(f"Parameter search space:")
    print(f"p: {list(p)}, d: {d_values}, q: {list(q)}")
    print(f"P: {list(P)}, D: {D}, Q: {list(Q)}, m: {m}")
    
    # Generate all different combinations of p, d, and q triplets
    pdq = [(x[0], d, x[1]) for x in list(itertools.product(p, q)) for d in d_values]
    seasonal_pdq = [(x[0], D, x[1], m) for x in list(itertools.product(P, Q))]
    
    model_results = []
    best_model = {}
    min_aic = float('inf')
    
    with warnings.catch_warnings():
        warnings.simplefilter("ignore", ConvergenceWarning)
        for param in pdq:
          for param_seasonal in seasonal_pdq:
            try:
                mod = sm.tsa.ARIMA(series, order=param, freq='D',seasonal_order=param_seasonal)
                results = mod.fit()
                
                if verbose:
                    print('ARIMA{}{} - AIC:{:.2f}'.format(param, param_seasonal, results.aic))
                    model_results.append({'aic': results.aic,
                                      'params': {'order': param, 'seasonal_order': param_seasonal},
                                      'model_obj': results})

                if results.aic < min_aic:
                    best_model = {'aic': results.aic,
                                  'params': {'order': param, 'seasonal_order': param_seasonal},
                                  'model_obj': results}
                    min_aic = results.aic
            except Exception as ex:
                if verbose:
                    print(f"Failed for ARIMA{param}{param_seasonal}: {str(ex)}")
                
    if verbose and best_model:
        print("Best Model params:{} AIC:{:.2f}".format(best_model['params'], best_model['aic']))  
    
    return best_model, model_results 

if __name__ == '__main__':
    for collection_name in db.list_collection_names():
       # Remove the restriction to process all stocks
       # if collection_name != "BAJAJELEC.NS":
       #     continue
       
       # Skip prediction collections to only process original stock data
       if "_predicted" in collection_name or "_LSTM_predicted" in collection_name or "_GCN_predicted" in collection_name or "_ARIMA_predicted" in collection_name:
           continue
       
       collection = db[collection_name]
       current_date = datetime.now()
       start_date = current_date - timedelta(days=5*365)  # Increased data range for better model training
       query = {'index': {'$gte': start_date}}
       stock_data = list(collection.find(query))
       
       if len(stock_data) < 50:
        continue  # Skip to the next collection
       
       # Convert MongoDB documents to DataFrame
       stock_df = pd.DataFrame(stock_data)
       stock_df = stock_df[['index', 'close']]  # Select relevant columns
       stock_df['index'] = pd.to_datetime(stock_df['index'])
       stock_df.set_index('index', inplace=True)
       stock_df.dropna(inplace=True)
       
       train_size = int(len(stock_data) * 4/5)  
       train=stock_df[:train_size]
       train_resampled = train.resample('D').mean()
       train_filled = train_resampled.interpolate(method='linear')
       test = stock_df.iloc[-(len(stock_data)-train_size+1):]

       new_df = train_filled
       log_series = np.log(new_df.close)
       
       # Proper Box-Jenkins Step 1: Identification
       print(f"\nProcessing {collection_name}...")
       print("Step 1: Identification - Testing Stationarity")
       
       # Test original series
       original_stationary = ad_fuller_test(new_df.close)
       print(f"Original series stationary: {original_stationary}")
       
       # Test log series
       log_stationary = ad_fuller_test(log_series)
       print(f"Log series stationary: {log_stationary}")
       
       # Test differenced log series
       log_series_shift = log_series - log_series.shift()
       log_series_shift = log_series_shift[~np.isnan(log_series_shift)]
       diff_log_stationary = ad_fuller_test(log_series_shift)
       print(f"Differenced log series stationary: {diff_log_stationary}")
       
       new_df['log_series'] = log_series
       new_df['log_series_shift'] = log_series_shift
       
       # Choose the appropriate series for modeling
       if log_stationary:
           modeling_series = new_df.log_series
           use_log_transform = True
           print("Using log-transformed series (stationary)")
       elif diff_log_stationary:
           modeling_series = new_df.log_series  # ARIMA will handle differencing
           use_log_transform = True
           print("Using log-transformed series with differencing")
       elif original_stationary:
           modeling_series = new_df.close
           use_log_transform = False
           print("Using original series (stationary)")
       else:
           modeling_series = new_df.close  # Let ARIMA handle differencing
           use_log_transform = False
           print("Using original series with differencing")
       
       # Box-Jenkins Step 2: Estimation
       print("\nStep 2: Parameter Estimation")
       best_model, all_models = auto_arima(param_max=2, series=modeling_series, seasonal_param_max=1, m=7)
       
       if not best_model:
           print(f"No suitable model found for {collection_name}")
           continue
       
       # Box-Jenkins Step 3: Diagnostic Checking (done in generate_predictions)
       print("\nStep 3: Model Diagnostics and Forecasting")
       params = best_model['params']
       pred_docs = generate_predictions(train_filled, test, collection_name, params, use_log_transform)
       
       pred_collection_name = f"{collection_name}_predicted_BoxJen"
       pred_collection = db[pred_collection_name]
       pred_collection.delete_many({})
       pred_collection.insert_many(pred_docs)
       
       print(f"Predictions saved for {collection_name}")