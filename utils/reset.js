require('dotenv').config();
const { connectDB, mongoose } = require('../config/mongodb.session');

(async () => {
    await connectDB();
    console.log('🗑️  Dropping database...');
    await mongoose.connection.db.dropDatabase();
    console.log('✅ Database dropped. Run: npm run seed');
    process.exit(0);
})();
