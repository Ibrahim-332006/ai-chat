const app = require('./app');
const config = require('./config');
const logger = require('./logger');

const PORT = config.port;

const server = app.listen(PORT, () => {
    logger.info('server started', { port: PORT, url: `http://localhost:${PORT}` });
});

server.on('error', (err) => {
    logger.error('server error', { err });
    process.exit(1);
});

function shutdown(signal) {
    logger.info('shutting down gracefully', { signal });
    server.close((err) => {
        if (err) {
            logger.error('error during shutdown', { err });
            process.exit(1);
        }
        logger.info('server closed');
        process.exit(0);
    });

    // Force close after 10s
    setTimeout(() => {
        logger.error('forcing shutdown after timeout');
        process.exit(1);
    }, 10_000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('unhandledRejection', (reason) => {
    logger.error('unhandled rejection', { reason });
});
