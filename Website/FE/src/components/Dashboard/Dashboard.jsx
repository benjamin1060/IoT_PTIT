import React, { useState, useEffect, useRef } from 'react';
import SummaryCard from '../SummaryCard/SummaryCard';
import DeviceControls from '../DeviceControl/DeviceControls';

import { Line } from 'react-chartjs-2';
import {
    Chart as ChartJS,
    CategoryScale,
    LinearScale,
    PointElement,
    LineElement,
    Title,
    Tooltip,
    Legend,
    Filler,
} from 'chart.js';

import styles from './Dashboard.module.css';

ChartJS.register(
    CategoryScale,
    LinearScale,
    PointElement,
    LineElement,
    Title,
    Tooltip,
    Legend,
    Filler
);

const initialChartData = {
    labels: [],
    datasets: [
        {
            label: 'Temperature (°C)',
            data: [],
            borderColor: 'rgba(255, 99, 132, 1)',
            backgroundColor: 'rgba(255, 99, 132, 0.2)',
            tension: 0.4,
            fill: true,
            yAxisID: 'y',
        },
        {
            label: 'Humidity (%)',
            data: [],
            borderColor: 'rgba(54, 162, 235, 1)',
            backgroundColor: 'rgba(54, 162, 235, 0.2)',
            tension: 0.4,
            fill: true,
            yAxisID: 'y',
        },
        {
            label: 'Light (lux)',
            data: [],
            borderColor: 'rgb(255, 205, 86)',
            backgroundColor: 'rgba(255, 205, 86, 0.1)',
            tension: 0.4,
            yAxisID: 'y1',
            fill: true
        },
        {
            label: 'Rainfall (mm)',
            data: [],
            borderColor: 'rgba(0, 255, 255, 1)',
            backgroundColor: 'rgba(0, 255, 255, 0.2)',
            tension: 0.4,
            fill: true,
            yAxisID: 'y',
        },
        {
            label: 'Wind Speed (m/s)',
            data: [],
            borderColor: 'rgba(153, 102, 255, 1)',
            backgroundColor: 'rgba(153, 102, 255, 0.2)',
            tension: 0.4,
            fill: true,
            yAxisID: 'y',
        },
    ],
};

const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { position: 'top' } },
    scales: {
        y: {
            type: 'linear',
            display: true,
            position: 'left',
            beginAtZero: true
        },
        y1: {
            type: 'linear',
            display: true,
            position: 'right',
            beginAtZero: true,
            grid: {
                drawOnChartArea: false,
            },
        },
    },
};

function Dashboard({ sensorData, ledStatus, sendCommand, isEsp32DataConnected, deviceLoading, warningStatus }) {
    const [chartData, setChartData] = useState(initialChartData);

    useEffect(() => {
        if (!sensorData || typeof sensorData.temperature === 'undefined') return;

        const { temperature, humidity, light, rainfall, windSpeed } = sensorData;
        const newLabel = new Date().toLocaleTimeString();

        setChartData(prevData => {
            const labels = [...prevData.labels, newLabel].slice(-10);
            const newTempData = [...prevData.datasets[0].data, temperature].slice(-10);
            const newHumidityData = [...prevData.datasets[1].data, humidity].slice(-10);
            const newLightData = [...prevData.datasets[2].data, light].slice(-10);
            const newRainfallData = [...prevData.datasets[3].data, rainfall || 0].slice(-10);
            const newWindSpeedData = [...prevData.datasets[4].data, windSpeed || 0].slice(-10);
            return {
                ...prevData,
                labels,
                datasets: [
                    { ...prevData.datasets[0], data: newTempData },
                    { ...prevData.datasets[1], data: newHumidityData },
                    { ...prevData.datasets[2], data: newLightData },
                    { ...prevData.datasets[3], data: newRainfallData },
                    { ...prevData.datasets[4], data: newWindSpeedData },
                ]
            };
        });
    }, [sensorData]);

    return (
        <div className={styles.dashboardContentWrapper}>
            <div className={styles.header}>
                <h1>Dashboard</h1>
            </div>

            <div className={styles.summaryCardsContainer}>
                <SummaryCard
                    title="Temperature"
                    value={sensorData?.temperature || 0}
                    unit="°C"
                    status="Normal"
                    statusType="normal"
                />
                <SummaryCard
                    title="Humidity"
                    value={sensorData?.humidity || 0}
                    unit="%"
                    status="High"
                    statusType="high"
                />
                <SummaryCard
                    title="Light"
                    value={sensorData?.light || 0}
                    unit="lux"
                    status="Bright"
                    statusType="bright"
                />
                <SummaryCard
                    title="Rainfall"
                    value={sensorData?.rainfall || 0}
                    unit="mm"
                    status={warningStatus?.rainfall ? "Warning!" : "Normal"}
                    statusType={warningStatus?.rainfall ? "warning" : "normal"}
                    isWarning={warningStatus?.rainfall}
                />
                <SummaryCard
                    title="Wind Speed"
                    value={sensorData?.windSpeed || 0}
                    unit="m/s"
                    status={warningStatus?.windSpeed ? "Warning!" : "Normal"}
                    statusType={warningStatus?.windSpeed ? "warning" : "normal"}
                    isWarning={warningStatus?.windSpeed}
                />
            </div>

            <div className={styles.chartsContainer}>
                <div className={styles.chartCard}>
                    <h3>Data visualization</h3>
                    <div className={styles.chartWrapper}>
                        <Line options={chartOptions} data={chartData} />
                    </div>
                </div>
            </div>

            <div className={styles.deviceControlsWrapper}>
                <DeviceControls
                    ledStatus={ledStatus}
                    sendCommand={sendCommand}
                    isEsp32DataConnected={isEsp32DataConnected}
                    deviceLoading={deviceLoading}
                />
            </div>
        </div>
    );
}
export default Dashboard;