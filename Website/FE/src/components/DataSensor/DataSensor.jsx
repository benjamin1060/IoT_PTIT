import React, { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import axios from 'axios';
import Pagination from '../Pagination/Pagination';
import { BsSearch } from 'react-icons/bs';
import styles from './DataSensor.module.css';

function useDebounce(value, delay) {
    const [debouncedValue, setDebouncedValue] = useState(value);

    useEffect(() => {
        const handler = setTimeout(() => {
            setDebouncedValue(value);
        }, delay);

        return () => {
            clearTimeout(handler);
        };
    }, [value, delay]);

    return debouncedValue;
}

const API_URL = 'http://localhost:3001/api';

const searchPlaceholders = {
    all: 'Search by ID, Temp, Humidity, Light, Rain, Wind, or Time',
    id: 'Search by ID',
    created_at: 'Search by date/time (dd/mm/yyyy, hh:ii:ss)',
    temperature: 'Search by Temperature',
    humidity: 'Search by Humidity',
    light: 'Search by Light',
    rainfall: 'Search by Rainfall',
    windSpeed: 'Search by Wind Speed'
};

function DataSensor({ isEsp32DataConnected }) {
    const [history, setHistory] = useState([]);
    const [searchParams, setSearchParams] = useSearchParams();
    const currentPage = parseInt(searchParams.get('page') || '1', 10);

    const [totalPages, setTotalPages] = useState(0);
    const [totalItems, setTotalItems] = useState(0);
    const [itemsRange, setItemsRange] = useState({ start: 0, end: 0 });

    const [searchTerm, setSearchTerm] = useState(searchParams.get('search') || '');
    const [searchField, setSearchField] = useState(searchParams.get('searchField') || 'all');
    const debouncedSearchTerm = useDebounce(searchTerm, 500);
    const [itemsPerPage, setItemsPerPage] = useState(parseInt(searchParams.get('limit') || '15', 10));
    const [sortConfig, setSortConfig] = useState({
        key: searchParams.get('sortKey') || 'created_at',
        direction: searchParams.get('sortDirection') || 'descending'
    });

    const fetchHistory = useCallback(async () => {
        try {
            const page = parseInt(searchParams.get('page') || '1', 10);
            const search = searchParams.get('search') || '';
            const searchField = searchParams.get('searchField') || 'all';
            const sortKey = searchParams.get('sortKey') || 'created_at';
            const sortDirection = searchParams.get('sortDirection') || 'descending';
            const limit = parseInt(searchParams.get('limit') || '15', 10);

            const response = await axios.get(`${API_URL}/data/history`, {
                params: {
                    page: page,
                    limit: limit,
                    search: search,
                    searchField: searchField,
                    sortKey: sortKey,
                    sortDirection: sortDirection,
                }
            });
            const { data, totalPages, totalItems } = response.data;
            setHistory(data);
            setTotalPages(totalPages);
            setTotalItems(totalItems);

            const start = (page - 1) * limit + 1;
            const end = start + data.length - 1;
            setItemsRange({ start, end });
        } catch (error) {
            console.error('Error fetching historical data:', error);
            setHistory([]);
            setTotalPages(0);
            setTotalItems(0);
            setItemsRange({ start: 0, end: 0 });
        }
    }, [searchParams]);

    useEffect(() => {
        fetchHistory();
    }, [fetchHistory]);

    useEffect(() => {
        const newSearchParams = new URLSearchParams(searchParams);

        newSearchParams.set('search', searchTerm.trim());
        newSearchParams.set('searchField', searchField);
        newSearchParams.set('limit', itemsPerPage.toString());
        newSearchParams.set('sortKey', sortConfig.key);
        newSearchParams.set('sortDirection', sortConfig.direction);

        if (parseInt(searchParams.get('page') || '1', 10) !== 1) {
            newSearchParams.set('page', '1');
        }

        setSearchParams(newSearchParams, { replace: true });
    }, [debouncedSearchTerm, searchField, itemsPerPage, sortConfig]);

    const handlePageChange = (newPage) => {
        const newSearchParams = new URLSearchParams(searchParams);
        newSearchParams.set('page', newPage.toString());
        setSearchParams(newSearchParams);
    };

    const getFormattedDate = (timestamp) => {
        return new Date(timestamp).toLocaleString('en-GB', { hour12: false });
    };

    const handleCopyClick = (textToCopy) => {
        navigator.clipboard.writeText(textToCopy).catch(err => {
            console.error('Failed to copy text: ', err);
        });
    };

    return (
        <div className={styles.pageWrapper}>
            <div className={styles.pageHeader}>
                <h1>Data Sensor</h1>
            </div>

            <div className={styles.filterBar}>
                <div className={styles.searchBar}>
                    <BsSearch className={styles.searchIcon} />
                    <input
                        type="text"
                        placeholder={searchPlaceholders[searchField] || 'Search...'}
                        value={searchTerm}
                        onChange={e => setSearchTerm(e.target.value)}
                    />
                </div>
                <select value={searchField} onChange={e => setSearchField(e.target.value)}>
                    <option value="all">Search in: All</option>
                    <option value="id">Search in: ID</option>
                    <option value="temperature">Search in: Temperature</option>
                    <option value="humidity">Search in: Humidity</option>
                    <option value="light">Search in: Light</option>
                    <option value="rainfall">Search in: Rainfall</option>
                    <option value="windSpeed">Search in: Wind Speed</option>
                    <option value="created_at">Search in: Time</option>
                </select>
                <select value={itemsPerPage} onChange={e => setItemsPerPage(parseInt(e.target.value, 10))}>
                    <option value="10">10 rows</option>
                    <option value="15">15 rows</option>
                    <option value="20">20 rows</option>
                    <option value="50">50 rows</option>
                    <option value="100">100 rows</option>
                </select>
                <select value={sortConfig.key} onChange={e => setSortConfig({ ...sortConfig, key: e.target.value })}>
                    <option value="created_at">Sort by: Time</option>
                    <option value="id">Sort by: ID</option>
                    <option value="temperature">Sort by: Temperature</option>
                    <option value="humidity">Sort by: Humidity</option>
                    <option value="light">Sort by: Light</option>
                    <option value="rainfall">Sort by: Rainfall</option>
                    <option value="windSpeed">Sort by: Wind Speed</option>
                </select>
                <select value={sortConfig.direction} onChange={e => setSortConfig({ ...sortConfig, direction: e.target.value })}>
                    <option value="ascending">Ascending</option>
                    <option value="descending">Descending</option>
                </select>
            </div>

            <div className={styles.tableCard}>
                <table>
                    <thead>
                        <tr>
                            <th>STT</th>
                            <th>Temperature (°C)</th>
                            <th>Humidity (%)</th>
                            <th>Light (lux)</th>
                            <th>Rainfall (mm)</th>
                            <th>Wind Speed (m/s)</th>
                            <th>Time</th>
                        </tr>
                    </thead>
                    <tbody>
                        {history.length > 0 ? history.map(record => {
                            const formattedDate = getFormattedDate(record.created_at);
                            return (
                                <tr key={record.id}>
                                    <td>{record.id}</td>
                                    <td>{record.temperature}</td>
                                    <td>{record.humidity}</td>
                                    <td>{record.light}</td>
                                    <td>{record.rain !== null ? record.rain : 'N/A'}</td>
                                    <td>{record.windSpeed !== null ? record.windSpeed : 'N/A'}</td>
                                    <td
                                        className={styles.timeCell}
                                        onClick={() => handleCopyClick(formattedDate)}
                                        title="Click to copy"
                                    >
                                        {formattedDate}
                                    </td>
                                </tr>
                            );
                        }) : (
                            <tr>
                                <td colSpan="7" style={{ textAlign: 'center', padding: '20px', color: 'var(--secondary-text-color)' }}>
                                    {isEsp32DataConnected ? 'No data found' : 'No data found (device may be disconnected)'}
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            <div className={styles.footer}>
                <span>
                    {totalItems > 0
                        ? `Displaying ${itemsRange.start}-${itemsRange.end} of ${totalItems} results`
                        : 'No data available.'}
                </span>
                <Pagination
                    currentPage={currentPage}
                    totalPages={totalPages}
                    onPageChange={handlePageChange}
                />
            </div>
        </div>
    );
}

export default DataSensor;