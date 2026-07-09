/**
 * Vercel Speed Insights Integration
 * This script loads and initializes Speed Insights for the Z-Drop application
 * Documentation: https://vercel.com/docs/speed-insights
 */
(async function() {
  try {
    // Import the Speed Insights module
    const { injectSpeedInsights } = await import('/@vercel/speed-insights/index.mjs');
    
    // Detect if we're in development
    const isDev = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    
    // Initialize Speed Insights
    injectSpeedInsights({
      debug: isDev, // Enable debug logging in development
      // Additional configuration options:
      // sampleRate: 1, // Send 100% of events (default: 1)
      // route: null, // Specify dynamic routes like '/blog/[slug]'
      // beforeSend: (event) => event, // Middleware to modify/filter events
    });
    
    if (isDev) {
      console.log('✅ Vercel Speed Insights initialized (development mode)');
    }
  } catch (error) {
    // Fail silently in production, log in development
    if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
      console.warn('⚠️ Failed to initialize Vercel Speed Insights:', error);
    }
  }
})();
