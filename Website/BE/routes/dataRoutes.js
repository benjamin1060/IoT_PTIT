import express from 'express';

const router = express.Router();

export default (db, currentLedStatus) => {
    // GET /api/data - Lấy dữ liệu cảm biến mới nhất
    router.get('/', async (req, res) => {
        try {
            const [rows] = await db.query('SELECT * FROM sensor_readings ORDER BY created_at DESC LIMIT 1');
            res.json({
                sensors: rows[0] || {}, // Nếu không có dữ liệu, trả về đối tượng rỗng
                leds: currentLedStatus,
            });
        } catch (error) {
            console.error('Error fetching real-time data:', error.message);
            res.status(500).json({ error: 'Failed to fetch real-time data' });
        }
    });

    // GET /api/data/history - Lấy dữ liệu cảm biến theo trang với phân trang, sắp xếp và tìm kiếm
    router.get('/history', async (req, res) => {
        try {
            const page = parseInt(req.query.page) || 1;
            const limit = parseInt(req.query.limit) || 15;
            const offset = (page - 1) * limit;
            const search = req.query.search || '';
            const searchField = req.query.searchField || 'all';

            const sortKey = req.query.sortKey || 'created_at';
            const sortDirection = req.query.sortDirection === 'ascending' ? 'ASC' : 'DESC';

            const allowedSortKeys = ['all', 'id', 'temperature', 'humidity', 'light', 'rainfall', 'windSpeed', 'created_at'];
            if (!allowedSortKeys.includes(sortKey)) {
                return res.status(400).json({ error: 'Invalid sort key' });
            }

            let filterConditions = [];
            let values = [];

            if (search) {
                switch (searchField) {
                    case 'all':
                        // For 'all', use LIKE to search across all fields (partial match)
                        const searchTermLike = `%${search}%`;
                        filterConditions.push(`(
                            CAST(id AS CHAR) LIKE ? OR
                            CAST(temperature AS CHAR) LIKE ? OR
                            CAST(humidity AS CHAR) LIKE ? OR
                            CAST(light AS CHAR) LIKE ? OR
                            CAST(rain AS CHAR) LIKE ? OR
                            CAST(windSpeed AS CHAR) LIKE ? OR
                            DATE_FORMAT(created_at, '%d/%m/%Y, %H:%i:%s') LIKE ?
                        )`);
                        values.push(searchTermLike, searchTermLike, searchTermLike, searchTermLike, searchTermLike, searchTermLike, searchTermLike);
                        break;
                    case 'id':
                        // Exact match for ID
                        filterConditions.push('id = ?');
                        values.push(parseInt(search) || 0);
                        break;
                    case 'temperature':
                        // Exact match for temperature
                        filterConditions.push('temperature = ?');
                        values.push(parseFloat(search) || 0);
                        break;
                    case 'humidity':
                        // Exact match for humidity
                        filterConditions.push('humidity = ?');
                        values.push(parseFloat(search) || 0);
                        break;
                    case 'light':
                        // Exact match for light
                        filterConditions.push('light = ?');
                        values.push(parseInt(search) || 0);
                        break;
                    case 'rainfall':
                        // Exact match for rainfall
                        filterConditions.push('rain = ?');
                        values.push(parseFloat(search) || 0);
                        break;
                    case 'windSpeed':
                        // Exact match for windSpeed
                        filterConditions.push('windSpeed = ?');
                        values.push(parseFloat(search) || 0);
                        break;
                    case 'created_at':
                        // Partial match for date/time (still use LIKE)
                        const searchTermDate = `%${search}%`;
                        filterConditions.push("DATE_FORMAT(created_at, '%d/%m/%Y, %H:%i:%s') LIKE ?");
                        values.push(searchTermDate);
                        break;
                    default:
                        break;
                }
            }

            const filterClause = filterConditions.length > 0 ? `WHERE ${filterConditions.join(' AND ')}` : '';

            const countSql = `SELECT COUNT(*) AS totalItems FROM sensor_readings ${filterClause}`;
            const [[{ totalItems }]] = await db.query(countSql, values);

            const totalPages = Math.ceil(totalItems / limit);

            const finalSortKey = sortKey === 'all' ? 'created_at' : sortKey;
            const finalSortDirection = sortKey === 'all' ? 'DESC' : sortDirection;

            const dataSql = `
                SELECT * FROM sensor_readings
                ${filterClause}
                ORDER BY ${finalSortKey} ${finalSortDirection}
                LIMIT ? OFFSET ?
            `;

            const queryValues = [...values, limit, offset];
            const [data] = await db.query(dataSql, queryValues);

            res.json({
                totalItems,
                totalPages,
                currentPage: page,
                data,
            });
        } catch (error) {
            console.error('Error fetching history:', error.message);
            res.status(500).json({ error: 'Failed to fetch sensor history' });
        }
    });

    return router;
};