# MongoDB Atlas Migration Guide

## Overview
This guide will help you migrate the HRFlow application from demo data to MongoDB Atlas.

## Prerequisites
- MongoDB Atlas account
- MongoDB Atlas cluster created
- Database user with appropriate permissions

## Step 1: Get MongoDB Atlas Connection String

1. Log in to your MongoDB Atlas account
2. Navigate to your cluster
3. Click "Connect" button
4. Choose "Connect your application"
5. Copy the connection string

Format should be: `mongodb+srv://username:password@cluster.mongodb.net/dbname`

## Step 2: Configure Network Access

1. In MongoDB Atlas, go to "Network Access"
2. Add your IP address to the whitelist
3. For development, you can add `0.0.0.0/0` (allows access from anywhere - not recommended for production)

## Step 3: Update Environment Variables

1. Open `backend/.env`
2. Replace the MONGODB_URI line:
   ```
   MONGODB_URI=demo
   ```
   with:
   ```
   MONGODB_URI=mongodb+srv://your-username:your-password@your-cluster.mongodb.net/hrflow
   ```

## Step 4: Run Database Migration

1. Install dependencies if needed:
   ```bash
   cd backend
   npm install
   ```

2. Run the seed script to populate your database with initial data:
   ```bash
   npm run seed
   ```

This will:
- Connect to your MongoDB Atlas database
- Clear any existing data
- Create demo users with proper relationships
- Set up admin, HR, manager, and employee accounts

## Step 5: Test the Application

1. Start the backend server:
   ```bash
   npm start
   ```

2. Test login with these credentials:
   - **Admin**: admin@hrflow.com / admin123
   - **HR**: hr.manager@hrflow.com / admin123  
   - **Manager**: team.lead@hrflow.com / admin123
   - **Employee**: developer1@hrflow.com / admin123

## Step 6: Verify Data Persistence

1. Create a new employee through the admin interface
2. Clock in/out for attendance
3. Create leave requests
4. Verify data persists after server restart

## Migration Changes Made

### Backend Files Updated
- ✅ `employeeController.js` - Removed demo mode logic, now uses MongoDB queries
- ✅ `attendanceController.js` - Removed demo store, now uses MongoDB
- ✅ `User.js` model - Removed demo mode conditional logic
- ✅ `Leave.js` model - Removed demo mode conditional logic
- ✅ `.env.example` - Updated to show MongoDB Atlas format

### New Files Created
- ✅ `src/database/seed.js` - Database seeding script
- ✅ `MONGODB_ATLAS_MIGRATION_GUIDE.md` - This guide

### Files No Longer Needed
- 🗑️ `src/utils/demoDatabase.js` - Can be deleted after migration
- 🗑️ `src/models/DemoUser.js` - Can be deleted after migration
- 🗑️ `src/models/DemoLeave.js` - Can be deleted after migration

## Troubleshooting

### Connection Issues
- **Error**: `MongoNetworkError`
- **Solution**: Check your IP is whitelisted in MongoDB Atlas

### Authentication Issues  
- **Error**: `Authentication failed`
- **Solution**: Verify username and password in connection string

### Database Not Found
- **Error**: `Database not found`
- **Solution**: Ensure database name exists in connection string

### Permission Issues
- **Error**: `Not authorized`
- **Solution**: Check user permissions in MongoDB Atlas

## Production Considerations

1. **Security**: Use environment variables for sensitive data
2. **IP Whitelisting**: Restrict to specific IPs in production
3. **Backups**: Enable automated backups in MongoDB Atlas
4. **Monitoring**: Set up monitoring and alerts
5. **Indexing**: Add database indexes for better performance

## Next Steps

After migration:
1. Test all functionality thoroughly
2. Set up proper monitoring
3. Configure automated backups
4. Review security settings
5. Update any documentation

## Support

If you encounter issues:
1. Check MongoDB Atlas logs
2. Verify network connectivity
3. Review application logs
4. Test with a simple MongoDB connection first

---

**Migration Status**: ✅ Code changes complete, ready for your MongoDB Atlas credentials
