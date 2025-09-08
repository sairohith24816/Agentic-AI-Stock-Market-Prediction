import React, { useEffect, useRef, useState } from "react";
import { createChart } from "lightweight-charts";
import Legend from "./Legend";

const SeriesChart = ({ selectedName, selectedInterval }) => {
  const chartContainerRef = useRef();
  const chartRef = useRef(null);
  const [seriesdata, setSeriesData] = useState([]);
  const [lineData, setLineData] = useState([]);
  const [lineDataLSTM, setLineDataLSTM] = useState([]);
  const [lineDataGCN, setLineDataGCN] = useState([]);
  const [lineDataBoxJenkins, setLineDataBoxJenkins] = useState([]);
  
  // Visibility state for each line series
  const [visibilityState, setVisibilityState] = useState({
    stockprice: true,
    arima: true,
    lstm: true,
    gcn: true,
    boxjenkins: true
  });

  // Store series references
  const seriesRefs = useRef({});

  const chartOptions = {
    layout: {
      textColor: "black",
      background: { type: "solid", color: "white" },
    },
    width: window.innerWidth,
    height: window.innerHeight - 100,
  };

  useEffect(() => {
    const fetchData = async () => {
      try {
        const stockName = selectedName;
        const interval = selectedInterval;

        const response = await fetch(
          `http://localhost:8080/get-stock/${stockName}/${interval}`
        );
        const rawData = await response.json();

        const lineResponse = await fetch(`http://localhost:8080/get-prediction/${stockName}`);
        const lineRawData = await lineResponse.json();

        const lineResponseLSTM = await fetch(`http://localhost:8080/get-prediction-LSTM/${stockName}`);
        const lineRawDataLSTM = await lineResponseLSTM.json();

        const lineResponseGCN = await fetch(`http://localhost:8080/get-prediction-GCN/${stockName}`);
        const lineRawDataLGCN = await lineResponseGCN.json();

        const lineResponseBoxJenkins = await fetch(`http://localhost:8080/get-prediction-BoxJenkins/${stockName}`);
        const lineRawDataBoxJenkins = await lineResponseBoxJenkins.json();
        
        if (Array.isArray(rawData)) {
          const transformedData = rawData.map((item) => {
            const value = typeof item.close === "number" ? item.close : 0;
            const formattedDate = new Date(item.index).toISOString().split("T")[0];
            return {
              time: formattedDate,
              value,
            };
          });
          setSeriesData(transformedData);

          if (Array.isArray(lineRawData)) {
            const transformedLineData = lineRawData.map((item) => ({
              time: new Date(item.index).toISOString().split("T")[0],
              value: typeof item.close === "number" ? item.close : 0
            }));
            transformedLineData.sort((a, b) => new Date(a.time) - new Date(b.time));
            setLineData(transformedLineData);
          } else {
            console.error("Invalid data structure received for line data:", lineRawData);
          }

          if (Array.isArray(lineRawDataLSTM)) {
            const transformedLineData = lineRawDataLSTM.map((item) => ({
              time: new Date(item.index).toISOString().split("T")[0],
              value: typeof item.close === "number" ? item.close : 0
            }));
            setLineDataLSTM(transformedLineData);
          } else {
            console.error("Invalid data structure received for line data:", lineRawData);
          }

          if (Array.isArray(lineRawDataLGCN)) {
            const transformedLineData = lineRawDataLGCN.map((item) => ({
              time: new Date(item.index).toISOString().split("T")[0],
              value: typeof item.close === "number" ? item.close : 0
            }));
            setLineDataGCN(transformedLineData);
          } else {
            console.error("Invalid data structure received for line data:", lineRawData);
          }

          if (Array.isArray(lineRawDataBoxJenkins)) {
            const transformedLineData = lineRawDataBoxJenkins.map((item) => ({
              time: new Date(item.index).toISOString().split("T")[0],
              value: typeof item.close === "number" ? item.close : 0
            }));
            setLineDataBoxJenkins(transformedLineData);
          } else {
            console.error("Invalid data structure received for Box-Jenkins data:", lineRawDataBoxJenkins);
          }



        } else {
          console.error("Invalid data structure received for series data:", rawData);
        }
      } catch (error) {
        console.error("Error fetching data:", error);
      }
    };
    fetchData();
  }, [selectedName, selectedInterval]); 

  useEffect(() => {
    const chart = createChart(chartContainerRef.current, chartOptions);
    chartRef.current = chart;

    // Create all series and store references
    const stockPriceSeries = chart.addLineSeries({ color: "green", lineWidth: 2 });
    const arimaSeries = chart.addLineSeries({ color: 'orange', lineWidth: 3 });
    const lstmSeries = chart.addLineSeries({ color: 'blue', lineWidth: 3 });
    const gcnSeries = chart.addLineSeries({ color: 'brown', lineWidth: 3 });
    const boxjenkinsSeries = chart.addLineSeries({ color: 'purple', lineWidth: 3 });

    // Store series references
    seriesRefs.current = {
      stockprice: stockPriceSeries,
      arima: arimaSeries,
      lstm: lstmSeries,
      gcn: gcnSeries,
      boxjenkins: boxjenkinsSeries
    };

    // Set data for each series
    stockPriceSeries.setData(seriesdata);
    arimaSeries.setData(lineData);
    lstmSeries.setData(lineDataLSTM);
    gcnSeries.setData(lineDataGCN);
    boxjenkinsSeries.setData(lineDataBoxJenkins);

    chart.timeScale().fitContent();

    const handleResize = () => {
      chart.applyOptions({ width: chartContainerRef.current.clientWidth });
    };

    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
      chart.remove();
    };
  }, [seriesdata, lineData, lineDataLSTM, lineDataGCN, lineDataBoxJenkins]);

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
        chartType="linechart" 
        visibilityState={visibilityState}
        onToggleVisibility={handleToggleVisibility}
      />
      <div ref={chartContainerRef} />
    </div>
  );
};

export default SeriesChart;
