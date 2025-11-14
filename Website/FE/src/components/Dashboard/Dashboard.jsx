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

const initialChart1Data = {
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
    ],
};

const initialChart2Data = {
    labels: [],
    datasets: [
        {
            label: 'Dust',
            data: [],
            borderColor: 'rgba(139, 69, 19, 1)',
            backgroundColor: 'rgba(139, 69, 19, 0.2)',
            tension: 0.4,
            fill: true,
            yAxisID: 'y',
        },
        {
            label: 'CO2',
            data: [],
            borderColor: 'rgba(0, 128, 0, 1)',
            backgroundColor: 'rgba(0, 128, 0, 0.2)',
            tension: 0.4,
            fill: true,
            yAxisID: 'y1',
        },
    ],
};

const chart1Options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { position: 'top' } },
    scales: {
        y: {
            type: 'linear',
            display: true,
            position: 'left',
            beginAtZero: true,
            title: {
                display: true,
                text: 'Temperature & Humidity'
            }
        },
        y1: {
            type: 'linear',
            display: true,
            position: 'right',
            beginAtZero: true,
                        title: {
                display: true,
                text: 'Light'
            },
            grid: {
                drawOnChartArea: false,
            },
        },
    },
};

const chart2Options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { position: 'top' } },
    scales: {
        y: {
            type: 'linear',
            display: true,
            position: 'left',
            beginAtZero: true,
            max: 1000,
            title: {
                display: true,
                text: 'Dust'
            }
        },
        y1: {
            type: 'linear',
            display: true,
            position: 'right',
            beginAtZero: true,
            max: 100,
            title: {
                display: true,
                text: 'CO2'
            },
            grid: {
                drawOnChartArea: false,
            },
        },
    },
};

function Dashboard({ sensorData, ledStatus, sendCommand, isEsp32DataConnected, deviceLoading, warningStatus }) {
    const [chart1Data, setChart1Data] = useState(initialChart1Data);
    const [chart2Data, setChart2Data] = useState(initialChart2Data);

    useEffect(() => {
        if (!sensorData || typeof sensorData.temperature === 'undefined') return;

        const { temperature, humidity, light, dust, co2 } = sensorData;
        const newLabel = new Date().toLocaleTimeString();

        // Update Chart 1 (Temperature, Humidity, Light)
        setChart1Data(prevData => {
            const labels = [...prevData.labels, newLabel].slice(-10);
            const newTempData = [...prevData.datasets[0].data, temperature].slice(-10);
            const newHumidityData = [...prevData.datasets[1].data, humidity].slice(-10);
            const newLightData = [...prevData.datasets[2].data, light].slice(-10);
            return {
                ...prevData,
                labels,
                datasets: [
                    { ...prevData.datasets[0], data: newTempData },
                    { ...prevData.datasets[1], data: newHumidityData },
                    { ...prevData.datasets[2], data: newLightData },
                ]
            };
        });

        // Update Chart 2 (Dust, CO2)
        setChart2Data(prevData => {
            const labels = [...prevData.labels, newLabel].slice(-10);
            const newDustData = [...prevData.datasets[0].data, dust || 0].slice(-10);
            const newCo2Data = [...prevData.datasets[1].data, co2 || 0].slice(-10);
            return {
                ...prevData,
                labels,
                datasets: [
                    { ...prevData.datasets[0], data: newDustData },
                    { ...prevData.datasets[1], data: newCo2Data },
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
                    status="Ambient"
                    statusType="normal"
                />
                <SummaryCard
                    title="Humidity"
                    value={sensorData?.humidity || 0}
                    unit="%"
                    status="Low"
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
                    title="Dust"
                    value={sensorData?.dust || 0}
                    unit=""
                    status={warningStatus?.active ? "Warning!" : "Normal"}
                    statusType={warningStatus?.active ? "warning" : "normal"}
                    isWarning={warningStatus?.active}
                />
                <SummaryCard
                    title="CO2"
                    value={sensorData?.co2 || 0}
                    unit=""
                    status={warningStatus?.active ? "Warning!" : "Normal"}
                    statusType={warningStatus?.active ? "warning" : "normal"}
                    isWarning={warningStatus?.active}
                />
            </div>

            <div className={styles.chartsContainer}>
                <div className={styles.chartCard}>
                    <h3>Environmental Data</h3>
                    <div className={styles.chartWrapper}>
                        <Line options={chart1Options} data={chart1Data} />
                    </div>
                </div>
                <div className={styles.chartCard}>
                    <h3>Air Quality Data</h3>
                    <div className={styles.chartWrapper}>
                        <Line options={chart2Options} data={chart2Data} />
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