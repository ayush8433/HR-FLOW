# Clock-In Validation Requirements Analysis

This plan analyzes the current clock-in validation system to determine if users can clock in when not connected to company WiFi and what conditions are required.

## Current Validation System Analysis

### Validation Modes
The system operates in two modes based on `STRICT_ATTENDANCE_VALIDATION` environment variable:

1. **Strict Mode** (`STRICT_ATTENDANCE_VALIDATION=true`): Currently enabled
2. **Relaxed Mode** (`STRICT_ATTENDANCE_VALIDATION=false`)

### Validation Conditions
The system checks multiple conditions for clock-in validation:

1. **Time Validation** (Always Required)
   - Must be within working hours: 7:00 PM - 4:00 AM
   - 15-minute grace period applies

2. **Location-Based Validations** (At least one required in strict mode)
   - **GPS Location**: Within 100m of office coordinates
   - **WiFi Network**: Connected to approved SSIDs
   - **IP Address**: From approved IP addresses

3. **Admin Override** (Special case)
   - Admin/HR users can override location validation
   - Still requires time validation

### Answer to User's Question

**Can a user clock in if not connected to company WiFi?**

**YES, but with conditions:**

#### In Strict Mode (Current Setting):
- User must pass **at least one** of the location-based validations:
  - ✅ GPS location within office geofence (100m radius)
  - ✅ Approved IP address (122.161.52.76)
  - ❌ Company WiFi (this is the failing condition)

#### In Relaxed Mode:
- User only needs to pass **time validation**
- All location validations are optional

### Validation Logic Flow

```
Time Valid? → NO → BLOCKED (always)
Time Valid? → YES → Check Mode:

Strict Mode:
  Location Valid? → YES → ALLOWED
  Network Valid? → YES → ALLOWED  
  IP Valid? → YES → ALLOWED
  All Invalid? → BLOCKED

Relaxed Mode:
  Time Valid? → YES → ALLOWED
```

### Risk Assessment System

The system calculates risk scores:
- Invalid location: +30 points
- Invalid network: +25 points  
- Invalid IP: +20 points
- Invalid time: +15 points
- Grace period: +5 points

Risk > 50 points OR all location validations fail → Requires admin review

### Access Levels

1. **Full Access**: All validations pass
2. **Limited Access**: Time valid but some location validations fail
3. **Blocked**: Time invalid OR all location validations fail (strict mode)

### Current Configuration

- Strict mode: ENABLED
- Office WiFi networks: Training_room, AIEDIAL_5G, Developers, Airtel_Shef Inc, Airtel_Shef Inc_5G
- Approved IP: 122.161.52.76
- Geofence: 100m radius from coordinates
- Working hours: 19:00-04:00 with 15min grace

## Recommendations

The current system provides flexibility while maintaining security:
1. Users can clock in without WiFi if they have valid GPS location or IP
2. Multiple fallback options prevent single point of failure
3. Risk assessment flags suspicious attempts for review
4. Admin override handles legitimate remote work scenarios
