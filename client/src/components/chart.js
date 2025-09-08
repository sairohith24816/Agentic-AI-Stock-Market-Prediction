import React, { useEffect, useRef, useState } from "react";
import { createChart } from "lightweight-charts";
import Legend from "./Legend";

const CandlestickChart = ({ selectedName, selectedInterval }) => {
  const chartContainerRef = useRef();
  const chartRef = useRef(null);
  const [candlestickData, setCandlestickData] = useState([]);
  const [lineData, setLineData] = useState([]);
  const [lineDataLSTM, setLineDataLSTM] = useState([]);
  const [lineDataGCN, setLineDataGCN] = useState([]);
  const [lineDataBoxJenkins, setLineDataBoxJenkins] = useState([]);

  // Visibility state for each line series (no stockprice for candlestick chart)
  const [visibilityState, setVisibilityState] = useState({
    arima: true,
    lstm: true,
    gcn: true,
    boxjenkins: true
  });

  // Store series references
  const seriesRefs = useRef({});

  useEffect(() => {
    const fetchData = async () => {
      try {
        let stockName = selectedName;
        let interval = selectedInterval;

        const response = await fetch(`http://localhost:8080/get-stock/${stockName}/${interval}`);
        const rawData = await response.json();
        const lineResponse = await fetch(`http://localhost:8080/get-prediction/${stockName}`);
        const lineRawData = await lineResponse.json();
      
        if (Array.isArray(rawData)) {
          const transformedData = rawData.map((item) => ({
            time: new Date(item.index).toISOString().split("T")[0],
            open: typeof item.open === "number" ? item.open : 0,
            high: typeof item.high === "number" ? item.high : 0,
            low: typeof item.low === "number" ? item.low : 0,
            close: typeof item.close === "number" ? item.close : 0
          }));
          setCandlestickData(transformedData);
          

          if (Array.isArray(lineRawData)) {
            const transformedData = lineRawData.map((item) => ({
              time: new Date(item.index).toISOString().split("T")[0],
              value: typeof item.close === "number" ? item.close : 0
            }));
            setLineData(transformedData);
            //console.log(lineData)
          
        } else {
          console.error("Invalid candlestick data structure received:", rawData);
        }

    }
  }
      catch (error) {
        console.error("Error fetching data:", error);
      }
    };

    fetchData();
  }, [selectedName, selectedInterval]);

   useEffect(() => {
    const fetchData = async () => {
      try {
        let stockName = selectedName;
        let interval = selectedInterval;

        const response = await fetch(`http://localhost:8080/get-stock/${stockName}/${interval}`);
        const rawData = await response.json();
        
      
        if (Array.isArray(rawData)) {
          const transformedData = rawData.map((item) => ({
            time: new Date(item.index).toISOString().split("T")[0],
            open: typeof item.open === "number" ? item.open : 0,
            high: typeof item.high === "number" ? item.high : 0,
            low: typeof item.low === "number" ? item.low : 0,
            close: typeof item.close === "number" ? item.close : 0
          }));
          setCandlestickData(transformedData);
          

    }
  }
      catch (error) {
        console.error("Error fetching data:", error);
      }
    };

    fetchData();
  }, [selectedName, selectedInterval]);

  useEffect(() => {
    const fetchData = async () => {
      try {
        let stockName = selectedName;
        let interval = selectedInterval;
  
        const lineResponse = await fetch(`http://localhost:8080/get-prediction/${stockName}`);
        const lineRawData = await lineResponse.json();
        lineRawData.sort((a, b) => a.index - b.index);

        const lineResponseLSTM = await fetch(`http://localhost:8080/get-prediction-LSTM/${stockName}`);
        const lineRawDataLSTM = await lineResponseLSTM.json();
        lineRawDataLSTM.sort((a, b) => a.index - b.index);

        const lineResponseGCN = await fetch(`http://localhost:8080/get-prediction-GCN/${stockName}`);
        const lineRawDataGCN = await lineResponseGCN.json();
        lineRawDataGCN.sort((a, b) => a.index - b.index);

        const lineResponseBoxJenkins = await fetch(`http://localhost:8080/get-prediction-BoxJenkins/${stockName}`);
        const lineRawDataBoxJenkins = await lineResponseBoxJenkins.json();
        lineRawDataBoxJenkins.sort((a, b) => a.index - b.index);
  
        if (Array.isArray(lineRawData)) {
          const transformedData = lineRawData.map((item) => ({
            time: new Date(item.index).toISOString().split("T")[0],
            value: typeof item.close === "number" ? item.close : 0
          }));
          
          transformedData.sort((a, b) => new Date(a.time) - new Date(b.time));
          setLineData(transformedData);
          
        
      } else {
        console.error("Invalid Line data structure received:", lineRawData);
      }

      if (Array.isArray(lineRawDataLSTM)) {
        const transformedData = lineRawDataLSTM.map((item) => ({
          time: new Date(item.index).toISOString().split("T")[0],
          value: typeof item.close === "number" ? item.close : 0
        }));
        
        transformedData.sort((a, b) => new Date(a.time) - new Date(b.time));
        setLineDataLSTM(transformedData);
        
      
    } else {
      console.error("Invalid Line data structure received:", lineRawDataLSTM);
    }


    if (Array.isArray(lineRawDataGCN)) {
      const transformedData = lineRawDataGCN.map((item) => ({
        time: new Date(item.index).toISOString().split("T")[0],
        value: typeof item.close === "number" ? item.close : 0
      }));
      
      transformedData.sort((a, b) => new Date(a.time) - new Date(b.time));
      setLineDataGCN(transformedData);
      
    
  } else {
    console.error("Invalid Line data structure received:", lineRawDataGCN);
  }

  if (Array.isArray(lineRawDataBoxJenkins)) {
    const transformedData = lineRawDataBoxJenkins.map((item) => ({
      time: new Date(item.index).toISOString().split("T")[0],
      value: typeof item.close === "number" ? item.close : 0
    }));
    
    transformedData.sort((a, b) => new Date(a.time) - new Date(b.time));
    setLineDataBoxJenkins(transformedData);
    
  } else {
    console.error("Invalid Line data structure received:", lineRawDataBoxJenkins);
  }
  
      } catch (error) {
        console.error("Error fetching data:", error);
      }
    };
  
    fetchData();
  }, [selectedName, selectedInterval]);


  
  

  useEffect(() => {
    if (candlestickData.length === 0) {
      return;
    }

    chartRef.current = createChart(chartContainerRef.current, {
      width: chartContainerRef.current.clientWidth-50,
      height: window.innerHeight -230,
    });

    const candlestickSeries = chartRef.current.addCandlestickSeries({
      upColor: "rgba(0, 150, 36, 1)",
      downColor: "rgba(255, 0, 0, 1)",
      borderUpColor: "rgba(0, 150, 36, 1)",
      borderDownColor: "rgba(255, 0, 0, 1)",
      wickUpColor: "rgba(0, 150, 36, 1)",
      wickDownColor: "rgba(255, 0, 0, 1)",
    });

    candlestickSeries.setData(candlestickData);
    
    // Create prediction series and store references
    const arimaSeries = chartRef.current.addLineSeries({ color: 'orange', lineWidth: 2 });
    const lstmSeries = chartRef.current.addLineSeries({ color: 'blue', lineWidth: 2 });
    const gcnSeries = chartRef.current.addLineSeries({ color: 'brown', lineWidth: 2 });
    const boxjenkinsSeries = chartRef.current.addLineSeries({ color: 'purple', lineWidth: 2 });

    // Store series references
    seriesRefs.current = {
      arima: arimaSeries,
      lstm: lstmSeries,
      gcn: gcnSeries,
      boxjenkins: boxjenkinsSeries
    };

    // Set data for each series
    arimaSeries.setData(lineData);
    lstmSeries.setData(lineDataLSTM);
    gcnSeries.setData(lineDataGCN);
    boxjenkinsSeries.setData(lineDataBoxJenkins);

    const handleResize = () => {
      chartRef.current.applyOptions({
        width: chartContainerRef.current.clientWidth,
      });
    };

    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
      chartRef.current.remove();
    };
  }, [candlestickData, lineData, lineDataLSTM, lineDataGCN, lineDataBoxJenkins]);

  // Handle visibility changes
  useEffect(() => {
    if (!chartRef.current || !seriesRefs.current) return;

    Object.keys(visibilityState).forEach(key => {
      const series = seriesRefs.current[key];
      if (series) {
        series.applyOptions({
          visible: visibilityState[key]
        });
      }
    });
  }, [visibilityState]);

  const handleToggleVisibility = (key, isVisible) => {
    setVisibilityState(prev => ({
      ...prev,
      [key]: isVisible
    }));
  };

  return (
    <div style={{ position: 'relative' }}>
      <Legend 
        chartType="candlestick" 
        visibilityState={visibilityState}
        onToggleVisibility={handleToggleVisibility}
      />
      <div ref={chartContainerRef} />
    </div>
  );
};

export default CandlestickChart;
