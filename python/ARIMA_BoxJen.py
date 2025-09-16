import pymongo
from statsmodels.tsa.arima.model import ARIMA
from datetime import datetime, timedelta
import calendar
# import pmdarima as pm  # Commented out due to NumPy compatibility issues
import matplotlib.pyplot as plt
import pandas as pd
from sklearn.metrics import mean_squared_error
from sklearn.linear_model import LinearRegression
import warnings
import numpy as np
from statsmodels.graphics.tsaplots import plot_acf, plot_pacf
from statsmodels.tools.sm_exceptions import ConvergenceWarning
from statsmodels.tsa.stattools import adfuller

# Connect to MongoDB
client = pymongo.MongoClient("mongodb://localhost:27017/")
db = client["stocks"]


def generate_predictions(stock_data, ticker):
    # Create DataFrame from stock_data
    print(f"Processing {ticker}...")
    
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

    # Simple ARIMA model approach (without auto_arima due to compatibility issues)
    # Using a basic ARIMA(1,1,1) model for simplicity
    try:
        model = ARIMA(train_filled['close'], order=(1, 1, 1))
        model_fit = model.fit()
        
        # Make predictions
        pred = model_fit.forecast(steps=test.shape[0])
        
    except Exception as e:
        print(f"ARIMA fitting failed for {ticker}: {e}")
        # Fallback to simple linear trend if ARIMA fails
        X = np.arange(len(train_filled)).reshape(-1, 1)
        y = train_filled['close'].values
        lr_model = LinearRegression().fit(X, y)
        
        # Predict for test period
        X_test = np.arange(len(train_filled), len(train_filled) + test.shape[0]).reshape(-1, 1)
        pred = lr_model.predict(X_test)
    actual_prices=stock_df.close[-len(pred):]
    
    mse = mean_squared_error(actual_prices, pred)

        
    pred_documents = []
    for date, close_pred in zip(test.index, pred):
        pred_doc = {
            'index': date.strftime("%Y-%m-%d"),  # Convert datetime to string
            'close': close_pred,
            'ticker': ticker,
            'MSE':mse
        }
        pred_documents.append(pred_doc)

    return pred_documents


for collection_name in db.list_collection_names():

       
       collection = db[collection_name]
       # Get current date
       current_date = datetime.now()
       start_date = current_date - timedelta(days=5*365)
       query = {'index': {'$gte': start_date}}
       stock_data = list(collection.find(query))

       if len(stock_data) < 50:
        continue  # Skip to the next collection
       pred_docs=generate_predictions(stock_data, collection_name)
       pred_collection_name = f"{collection_name}_ARIMA_predicted"
       pred_collection = db[pred_collection_name]
       pred_collection.delete_many({})
       pred_collection.insert_many(pred_docs)

