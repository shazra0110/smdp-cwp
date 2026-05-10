from flask import Flask, jsonify, request
from flask_cors import CORS
from flask_jwt_extended import JWTManager, create_access_token, jwt_required, get_jwt_identity
from functools import wraps
import os
from datetime import datetime, timedelta
from dotenv import load_dotenv
import json
from uuid import uuid4
import boto3
from boto3.dynamodb.conditions import Key

load_dotenv()

app = Flask(__name__)
CORS(app)

DYNAMODB_REGION = os.getenv("AWS_REGION", "us-east-1")
DYNAMODB_TABLE_READINGS = os.getenv("DYNAMODB_TABLE_READINGS", "smdp-meter-readings")

dynamodb = boto3.resource("dynamodb", region_name=DYNAMODB_REGION)
readings_table = dynamodb.Table(DYNAMODB_TABLE_READINGS)


# Configuration
app.config['JWT_SECRET_KEY'] = os.getenv('JWT_SECRET_KEY', 'your-secret-key-change-in-prod')
app.config['JWT_ACCESS_TOKEN_EXPIRES'] = timedelta(days=30)

jwt = JWTManager(app)

USERS_FILE = 'users.json'
METERS_FILE = 'meters.json'

def load_json_db(filepath, default_data):
    if os.path.exists(filepath):
        try:
            with open(filepath, 'r') as f:
                return json.load(f)
        except:
            pass
    return default_data

def save_json_db(filepath, data):
    with open(filepath, 'w') as f:
        json.dump(data, f, indent=4)

DEFAULT_USERS_DB = {
    'admin@smdp.com': {
        'id': 'admin-1',
        'email': 'admin@smdp.com',
        'name': 'Admin User',
        'role': 'admin',
        'password_hash': 'hashed_password_123'
    },
    'user@smdp.com': {
        'id': 'user-1',
        'email': 'user@smdp.com',
        'name': 'John Doe',
        'role': 'user',
        'password_hash': 'hashed_password_456',
        'meter_id': 'METER-001'
    }
}

DEFAULT_METERS_DB = {
    'METER-001': {
        'id': 'METER-001',
        'user_id': 'user-1',
        'location': '123 Main St, City',
        'type': 'electricity',
        'installed_date': '2023-01-15',
        'status': 'active'
    },
    'METER-002': {
        'id': 'METER-002',
        'user_id': 'user-2',
        'location': '456 Oak Ave, City',
        'type': 'water',
        'installed_date': '2023-02-20',
        'status': 'active'
    }
}

USERS_DB = load_json_db(USERS_FILE, DEFAULT_USERS_DB)
METERS_DB = load_json_db(METERS_FILE, DEFAULT_METERS_DB)

# Mock IoT readings
READINGS_DB = {}

def generate_mock_readings(meter_id, days=7):
    """Generate mock IoT readings for the last N days"""
    readings = []
    now = datetime.utcnow()
    for day in range(days):
        timestamp = now - timedelta(days=day)
        for hour in range(24):
            reading_time = timestamp.replace(hour=hour, minute=0, second=0)
            readings.append({
                'id': str(uuid4()),
                'meter_id': meter_id,
                'timestamp': reading_time.isoformat(),
                'value': round(15 + (hash(str(reading_time)) % 20), 2),  # Mock value between 15-35
                'unit': 'kWh' if METERS_DB.get(meter_id, {}).get('type') == 'electricity' else 'm³'
            })
    return readings

# ============= AUTH ROUTES =============

@app.route('/api/auth/login', methods=['POST'])
def login():
    """Mock login endpoint - replace with Firebase Auth in production"""
    data = request.get_json()
    email = data.get('email')
    password = data.get('password')
    
    user = USERS_DB.get(email)
    if not user:
        return jsonify({'error': 'Invalid credentials'}), 401
    
    # In production, use firebase_admin.auth to verify
    access_token = create_access_token(identity=email)
    return jsonify({
        'access_token': access_token,
        'user': {
            'id': user['id'],
            'email': user['email'],
            'name': user['name'],
            'role': user['role']
        }
    }), 200

@app.route('/api/auth/logout', methods=['POST'])
@jwt_required()
def logout():
    """Logout endpoint"""
    return jsonify({'message': 'Logged out successfully'}), 200

@app.route('/api/auth/me', methods=['GET'])
@jwt_required()
def get_current_user():
    """Get current authenticated user"""
    email = get_jwt_identity()
    user = USERS_DB.get(email)
    if not user:
        return jsonify({'error': 'User not found'}), 404
    
    user_data = user.copy()
    user_data.pop('password_hash', None)
    return jsonify(user_data), 200

# ============= ADMIN ROUTES =============

def admin_required(f):
    """Decorator to check if user is admin"""
    @wraps(f)
    @jwt_required()
    def decorated_function(*args, **kwargs):
        email = get_jwt_identity()
        user = USERS_DB.get(email)
        if not user or user['role'] != 'admin':
            return jsonify({'error': 'Admin access required'}), 403
        return f(*args, **kwargs)
    return decorated_function

@app.route('/api/admin/dashboard', methods=['GET'])
@admin_required
def admin_dashboard():
    """Admin dashboard data"""
    total_meters = len(METERS_DB)
    total_users = len([u for u in USERS_DB.values() if u['role'] == 'user'])
    active_meters = len([m for m in METERS_DB.values() if m['status'] == 'active'])
    
    # Calculate total consumption
    total_consumption = 0
    for meter in METERS_DB.values():
        readings = READINGS_DB.get(meter['id'], [])
        total_consumption += sum(r['value'] for r in readings)
    
    return jsonify({
        'total_meters': total_meters,
        'active_meters': active_meters,
        'total_users': total_users,
        'total_consumption': round(total_consumption, 2),
        'last_updated': datetime.utcnow().isoformat()
    }), 200

@app.route('/api/admin/meters', methods=['GET'])
@admin_required
def get_all_meters():
    """Get all meters (admin only)"""
    return jsonify(list(METERS_DB.values())), 200

@app.route('/api/admin/users', methods=['GET'])
@admin_required
def get_all_users():
    """Get all users (admin only)"""
    users = []
    for user in USERS_DB.values():
        user_data = user.copy()
        user_data.pop('password_hash', None)
        users.append(user_data)
    return jsonify(users), 200

@app.route('/api/admin/users', methods=['POST'])
@admin_required
def create_user():
    data = request.get_json()
    email = data.get('email')
    
    if not email or email in USERS_DB:
        return jsonify({'error': 'Invalid email or user already exists'}), 400
        
    new_user = {
        'id': f"user-{len(USERS_DB) + 1}",
        'email': email,
        'name': data.get('name', 'New User'),
        'role': data.get('role', 'user'),
        'password_hash': 'default_hash'
    }
    USERS_DB[email] = new_user
    save_json_db(USERS_FILE, USERS_DB)
    return jsonify(new_user), 201

@app.route('/api/admin/users/<email>', methods=['PUT'])
@admin_required
def update_user(email):
    if email not in USERS_DB:
        return jsonify({'error': 'User not found'}), 404
        
    data = request.get_json()
    if 'name' in data:
        USERS_DB[email]['name'] = data['name']
    if 'role' in data:
        USERS_DB[email]['role'] = data['role']
        
    save_json_db(USERS_FILE, USERS_DB)
    user_data = USERS_DB[email].copy()
    user_data.pop('password_hash', None)
    return jsonify(user_data), 200

@app.route('/api/admin/users/<email>', methods=['DELETE'])
@admin_required
def delete_user(email):
    if email not in USERS_DB:
        return jsonify({'error': 'User not found'}), 404
    
    if email == get_jwt_identity():
        return jsonify({'error': 'Cannot delete yourself'}), 400
        
    del USERS_DB[email]
    save_json_db(USERS_FILE, USERS_DB)
    return jsonify({'message': 'User deleted'}), 200

@app.route('/api/admin/readings', methods=['GET'])
@admin_required
def get_all_readings():
    """Get all IoT readings from DynamoDB (admin only)"""
    meter_id = request.args.get('meter_id')
    
    try:
        if meter_id:
            resp = readings_table.query(
                KeyConditionExpression=Key('meterid').eq(meter_id),
                ScanIndexForward=False,
                Limit=100
            )
            items = resp.get('Items', [])
        else:
            resp = readings_table.scan(Limit=100)
            items = resp.get('Items', [])
            
        readings = [
            {
                'meter_id': item.get('meterid'),
                'timestamp': item.get('timestamp'),
                'value': float(item.get('value', 0)),
                'unit': 'kWh' if METERS_DB.get(item.get('meterid'), {}).get('type') == 'electricity' else 'm³'
            }
            for item in items
        ]
        readings.sort(key=lambda x: x['timestamp'], reverse=True)
        return jsonify(readings), 200
    except Exception as e:
        print("DynamoDB error:", e)
        return jsonify({'error': 'Failed to load readings'}), 500

@app.route('/api/admin/alerts', methods=['GET'])
@admin_required
def get_alerts():
    """Get system alerts"""
    alerts = [
        {
            'id': 'alert-1',
            'meter_id': 'METER-001',
            'type': 'high_consumption',
            'message': 'High consumption detected on METER-001',
            'timestamp': (datetime.utcnow() - timedelta(hours=2)).isoformat(),
            'resolved': False
        }
    ]
    return jsonify(alerts), 200

# ============= USER ROUTES =============

@app.route('/api/user/dashboard', methods=['GET'])
@jwt_required()
def user_dashboard():
    """User dashboard data"""
    email = get_jwt_identity()
    user = USERS_DB.get(email)
    meter_id = user.get('meter_id')
    
    if not meter_id:
        return jsonify({'error': 'No meter assigned'}), 404
    
    meter = METERS_DB.get(meter_id)
    readings = READINGS_DB.get(meter_id, [])
    
    # Calculate stats
    today_consumption = sum(r['value'] for r in readings if r['timestamp'].startswith(datetime.utcnow().strftime('%Y-%m-%d')))
    avg_consumption = sum(r['value'] for r in readings) / len(readings) if readings else 0
    
    return jsonify({
        'meter': meter,
        'today_consumption': round(today_consumption, 2),
        'avg_consumption': round(avg_consumption, 2),
        'total_readings': len(readings),
        'last_updated': datetime.utcnow().isoformat()
    }), 200

@app.route('/api/user/meter', methods=['GET'])
@jwt_required()
def get_user_meter():
    """Get user's meter details"""
    email = get_jwt_identity()
    user = USERS_DB.get(email)
    meter_id = user.get('meter_id')
    
    if not meter_id:
        return jsonify({'error': 'No meter assigned'}), 404
    
    return jsonify(METERS_DB.get(meter_id)), 200

@app.route('/api/user/profile', methods=['PUT'])
@jwt_required()
def update_profile():
    email = get_jwt_identity()
    user = USERS_DB.get(email)
    
    if not user:
        return jsonify({'error': 'User not found'}), 404
        
    data = request.get_json()
    if 'name' in data:
        user['name'] = data['name']
        save_json_db(USERS_FILE, USERS_DB)
        
    user_data = user.copy()
    user_data.pop('password_hash', None)
    return jsonify(user_data), 200

@app.route('/api/user/readings', methods=['GET'])
@jwt_required()
def get_user_readings():
    """Get user's IoT readings"""
    email = get_jwt_identity()
    user = USERS_DB.get(email)
    meter_id = user.get('meter_id')

    if not meter_id:
        return jsonify({'error': 'No meter assigned'}), 404

    try:
        resp = readings_table.query(
            KeyConditionExpression=Key('meterid').eq(meter_id),
            ScanIndexForward=False,  # newest first
            Limit=168
        )
        items = resp.get('Items', [])
    except Exception as e:
        print("DynamoDB error:", e)
        return jsonify({'error': 'Failed to load readings'}), 500

    readings = [
        {
            'meter_id': item.get('meterid'),
            'timestamp': item.get('timestamp'),
            'value': float(item.get('value', 0)),
            'unit': 'kWh' if METERS_DB.get(meter_id, {}).get('type') == 'electricity' else 'm³'
        }
        for item in items
    ]

    return jsonify(readings), 200

    
@app.route('/api/user/alerts', methods=['GET'])
@jwt_required()
def get_user_alerts():
    """Get user alerts"""
    email = get_jwt_identity()
    user = USERS_DB.get(email)
    meter_id = user.get('meter_id')
    
    alerts = [
        {
            'id': 'alert-1',
            'type': 'threshold_exceeded',
            'message': 'Your consumption exceeded the weekly average',
            'timestamp': (datetime.utcnow() - timedelta(days=1)).isoformat(),
            'read': False
        },
        {
            'id': 'alert-2',
            'type': 'maintenance',
            'message': 'Meter maintenance scheduled for next week',
            'timestamp': (datetime.utcnow() - timedelta(days=3)).isoformat(),
            'read': True
        }
    ]
    return jsonify(alerts), 200

# ============= HEALTH & SYSTEM ROUTES =============

@app.route('/api/health', methods=['GET'])
def health():
    """Health check endpoint"""
    return jsonify({'status': 'healthy', 'timestamp': datetime.utcnow().isoformat()}), 200

@app.route('/api/system/stats', methods=['GET'])
def system_stats():
    """System statistics"""
    return jsonify({
        'total_meters': len(METERS_DB),
        'total_users': len(USERS_DB),
        'total_readings': sum(len(r) for r in READINGS_DB.values()),
        'uptime': 'running'
    }), 200

# ============= IoT DATA INGESTION ROUTES =============

@app.route('/api/iot/readings', methods=['POST'])
def ingest_iot_data():
    """IoT data ingestion endpoint - for meter devices to push data"""
    data = request.get_json()
    meter_id = data.get('meter_id')
    value = data.get('value')
    timestamp = data.get('timestamp', datetime.utcnow().isoformat())
    
    if not meter_id or value is None:
        return jsonify({'error': 'Missing meter_id or value'}), 400
    
    if meter_id not in READINGS_DB:
        READINGS_DB[meter_id] = []
    
    reading = {
        'id': str(uuid4()),
        'meter_id': meter_id,
        'timestamp': timestamp,
        'value': value,
        'unit': 'kWh' if METERS_DB.get(meter_id, {}).get('type') == 'electricity' else 'm³'
    }
    
    READINGS_DB[meter_id].append(reading)
    
    return jsonify({
        'message': 'Reading recorded',
        'reading': reading
    }), 201

@app.route('/api/iot/batch', methods=['POST'])
def ingest_batch_readings():
    """Batch IoT data ingestion"""
    data = request.get_json()
    readings = data.get('readings', [])
    
    processed = 0
    for reading in readings:
        meter_id = reading.get('meter_id')
        if meter_id not in READINGS_DB:
            READINGS_DB[meter_id] = []
        
        READINGS_DB[meter_id].append({
            'id': str(uuid4()),
            'meter_id': meter_id,
            'timestamp': reading.get('timestamp', datetime.utcnow().isoformat()),
            'value': reading.get('value'),
            'unit': 'kWh' if METERS_DB.get(meter_id, {}).get('type') == 'electricity' else 'm³'
        })
        processed += 1
    
    return jsonify({
        'message': f'{processed} readings processed',
        'count': processed
    }), 201

# ============= ERROR HANDLERS =============

@app.errorhandler(404)
def not_found(error):
    return jsonify({'error': 'Not found'}), 404

@app.errorhandler(500)
def internal_error(error):
    return jsonify({'error': 'Internal server error'}), 500

if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5000)
