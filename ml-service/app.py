# AI/ML Anomaly Detection Service
# Features in this service:
# - Route deviation detection using GPS tracking
# - Prolonged inactivity monitoring
# - Risk assessment based on location patterns
# - Behavioral anomaly detection
# - Predictive analytics for patrol routing
# TODO: Add crowd density prediction
# TODO: Implement weather-based risk adjustment
# TODO: Add facial recognition for lost tourist identification

from flask import Flask, request, jsonify
from flask_cors import CORS
import os
import logging
import numpy as np
import pandas as pd
from datetime import datetime, timedelta
import joblib
from geopy.distance import geodesic
import psycopg2
from psycopg2.extras import RealDictCursor
from sklearn.ensemble import IsolationForest
from sklearn.preprocessing import StandardScaler
import warnings
warnings.filterwarnings('ignore')

# Import custom modules
from models.anomaly_detector import AnomalyDetector
from models.risk_assessor import RiskAssessor
from models.route_predictor import RoutePredictor
from services.database_service import DatabaseService
from services.geofence_service import GeofenceService
from utils.location_utils import LocationUtils

app = Flask(__name__)
CORS(app)

# Configuration
app.config['DEBUG'] = os.getenv('FLASK_ENV') == 'development'
DATABASE_URL = f"postgresql://{os.getenv('DB_USER')}:{os.getenv('DB_PASS')}@{os.getenv('DB_HOST')}:{os.getenv('DB_PORT')}/{os.getenv('DB_NAME')}"

# Logging setup
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# Initialize services
db_service = DatabaseService(DATABASE_URL)
geofence_service = GeofenceService()
location_utils = LocationUtils()

# Initialize ML models
anomaly_detector = AnomalyDetector()
risk_assessor = RiskAssessor()
route_predictor = RoutePredictor()

@app.route('/health', methods=['GET'])
def health_check():
    """Health check endpoint"""
    return jsonify({
        'status': 'healthy',
        'service': 'GuardianTrail ML Service',
        'timestamp': datetime.utcnow().isoformat(),
        'models_loaded': {
            'anomaly_detector': anomaly_detector.is_loaded(),
            'risk_assessor': risk_assessor.is_loaded(),
            'route_predictor': route_predictor.is_loaded()
        }
    })

@app.route('/analyze-movement', methods=['POST'])
def analyze_movement():
    """
    Analyze tourist movement for anomalies
    Expected input: tourist_id, location_history, current_location
    Returns: anomaly status, risk level, recommendations
    """
    try:
        data = request.get_json()
        tourist_id = data.get('tourist_id')
        location_history = data.get('location_history', [])
        current_location = data.get('current_location')
        
        if not tourist_id or not current_location:
            return jsonify({'error': 'Missing required data'}), 400
        
        # Get tourist profile and planned route
        tourist_profile = db_service.get_tourist_profile(tourist_id)
        planned_route = db_service.get_planned_route(tourist_id)
        
        # Analyze for various anomalies
        analysis_results = {
            'tourist_id': tourist_id,
            'timestamp': datetime.utcnow().isoformat(),
            'status': 'normal',
            'anomalies': [],
            'risk_level': 'low',
            'confidence': 0.0,
            'recommendations': []
        }
        
        # 1. Route Deviation Analysis
        if planned_route and location_history:
            route_deviation = analyze_route_deviation(
                location_history, planned_route, current_location
            )
            
            if route_deviation['is_deviation']:
                analysis_results['anomalies'].append({
                    'type': 'route_deviation',
                    'severity': route_deviation['severity'],
                    'details': route_deviation['details'],
                    'confidence': route_deviation['confidence']
                })
        
        # 2. Inactivity Detection
        if location_history:
            inactivity_result = detect_prolonged_inactivity(location_history)
            
            if inactivity_result['is_inactive']:
                analysis_results['anomalies'].append({
                    'type': 'prolonged_inactivity',
                    'severity': inactivity_result['severity'],
                    'details': inactivity_result['details'],
                    'confidence': inactivity_result['confidence']
                })
        
        # 3. Risky Area Detection
        risky_area_result = check_risky_area(current_location)
        
        if risky_area_result['is_risky']:
            analysis_results['anomalies'].append({
                'type': 'risky_area',
                'severity': risky_area_result['severity'],
                'details': risky_area_result['details'],
                'confidence': risky_area_result['confidence']
            })
        
        # 4. Speed Anomaly Detection
        if len(location_history) >= 2:
            speed_anomaly = detect_speed_anomaly(location_history)
            
            if speed_anomaly['is_anomaly']:
                analysis_results['anomalies'].append({
                    'type': 'speed_anomaly',
                    'severity': speed_anomaly['severity'],
                    'details': speed_anomaly['details'],
                    'confidence': speed_anomaly['confidence']
                })
        
        # Calculate overall risk level and status
        analysis_results['risk_level'] = calculate_overall_risk(analysis_results['anomalies'])
        analysis_results['status'] = 'alert' if analysis_results['anomalies'] else 'normal'
        analysis_results['confidence'] = calculate_confidence_score(analysis_results['anomalies'])
        
        # Generate recommendations
        analysis_results['recommendations'] = generate_recommendations(
            analysis_results['anomalies'], tourist_profile
        )
        
        # Log the analysis
        logger.info(f"Movement analysis completed for tourist {tourist_id}: {analysis_results['status']}")
        
        return jsonify(analysis_results)
        
    except Exception as e:
        logger.error(f"Movement analysis failed: {str(e)}")
        return jsonify({'error': 'Analysis failed', 'details': str(e)}), 500

def analyze_route_deviation(location_history, planned_route, current_location):
    """Analyze if tourist has deviated from planned route"""
    try:
        # Calculate deviation from planned route
        min_distance_to_route = float('inf')
        
        for route_point in planned_route:
            distance = geodesic(
                (current_location['latitude'], current_location['longitude']),
                (route_point['latitude'], route_point['longitude'])
            ).meters
            min_distance_to_route = min(min_distance_to_route, distance)
        
        # Define thresholds
        MINOR_DEVIATION_THRESHOLD = 500  # 500 meters
        MAJOR_DEVIATION_THRESHOLD = 2000  # 2km
        
        if min_distance_to_route > MAJOR_DEVIATION_THRESHOLD:
            return {
                'is_deviation': True,
                'severity': 'high',
                'details': f'Tourist is {min_distance_to_route:.0f}m away from planned route',
                'confidence': min(0.9, min_distance_to_route / MAJOR_DEVIATION_THRESHOLD)
            }
        elif min_distance_to_route > MINOR_DEVIATION_THRESHOLD:
            return {
                'is_deviation': True,
                'severity': 'medium',
                'details': f'Tourist is {min_distance_to_route:.0f}m away from planned route',
                'confidence': min_distance_to_route / MAJOR_DEVIATION_THRESHOLD
            }
        
        return {'is_deviation': False}
        
    except Exception as e:
        logger.error(f"Route deviation analysis failed: {str(e)}")
        return {'is_deviation': False}

def detect_prolonged_inactivity(location_history):
    """Detect if tourist has been inactive for too long"""
    try:
        if len(location_history) < 2:
            return {'is_inactive': False}
        
        # Calculate time and distance differences
        last_significant_movement = None
        movement_threshold = 50  # 50 meters
        
        for i in range(len(location_history) - 1, 0, -1):
            current_point = location_history[i]
            previous_point = location_history[i-1]
            
            distance = geodesic(
                (current_point['latitude'], current_point['longitude']),
                (previous_point['latitude'], previous_point['longitude'])
            ).meters
            
            if distance > movement_threshold:
                last_significant_movement = datetime.fromisoformat(current_point['timestamp'].replace('Z', '+00:00'))
                break
        
        if last_significant_movement:
            inactive_duration = datetime.utcnow().replace(tzinfo=last_significant_movement.tzinfo) - last_significant_movement
            inactive_minutes = inactive_duration.total_seconds() / 60
            
            # Define thresholds based on time of day and location type
            WARNING_THRESHOLD = 30  # 30 minutes
            CRITICAL_THRESHOLD = 60  # 1 hour
            
            if inactive_minutes > CRITICAL_THRESHOLD:
                return {
                    'is_inactive': True,
                    'severity': 'high',
                    'details': f'No significant movement for {inactive_minutes:.0f} minutes',
                    'confidence': min(0.9, inactive_minutes / CRITICAL_THRESHOLD)
                }
            elif inactive_minutes > WARNING_THRESHOLD:
                return {
                    'is_inactive': True,
                    'severity': 'medium',
                    'details': f'No significant movement for {inactive_minutes:.0f} minutes',
                    'confidence': inactive_minutes / CRITICAL_THRESHOLD
                }
        
        return {'is_inactive': False}
        
    except Exception as e:
        logger.error(f"Inactivity detection failed: {str(e)}")
        return {'is_inactive': False}

def check_risky_area(location):
    """Check if current location is in a known risky area"""
    try:
        # Get risk zones from database
        risk_zones = db_service.get_risk_zones()
        
        for zone in risk_zones:
            if geofence_service.is_point_in_polygon(location, zone['boundary']):
                return {
                    'is_risky': True,
                    'severity': zone['risk_level'],
                    'details': f"Tourist is in {zone['name']} (Risk: {zone['risk_level']})",
                    'confidence': 0.8,
                    'zone_info': {
                        'name': zone['name'],
                        'risk_level': zone['risk_level'],
                        'description': zone.get('description', ''),
                        'recommendations': zone.get('recommendations', [])
                    }
                }
        
        return {'is_risky': False}
        
    except Exception as e:
        logger.error(f"Risky area check failed: {str(e)}")
        return {'is_risky': False}

def detect_speed_anomaly(location_history):
    """Detect unusual speed patterns"""
    try:
        if len(location_history) < 3:
            return {'is_anomaly': False}
        
        speeds = []
        
        for i in range(1, len(location_history)):
            current_point = location_history[i]
            previous_point = location_history[i-1]
            
            distance = geodesic(
                (current_point['latitude'], current_point['longitude']),
                (previous_point['latitude'], previous_point['longitude'])
            ).meters
            
            time_diff = (
                datetime.fromisoformat(current_point['timestamp'].replace('Z', '+00:00')) -
                datetime.fromisoformat(previous_point['timestamp'].replace('Z', '+00:00'))
            ).total_seconds()
            
            if time_diff > 0:
                speed_mps = distance / time_diff  # meters per second
                speed_kmh = speed_mps * 3.6  # convert to km/h
                speeds.append(speed_kmh)
        
        if not speeds:
            return {'is_anomaly': False}
        
        # Analyze speed patterns
        avg_speed = np.mean(speeds)
        max_speed = max(speeds)
        recent_speeds = speeds[-3:]  # Last 3 readings
        
        # Define thresholds
        MAX_WALKING_SPEED = 8  # km/h
        MAX_VEHICLE_SPEED_CITY = 60  # km/h
        SUDDEN_STOP_THRESHOLD = 5  # significant speed drop
        
        # Check for anomalies
        if max_speed > MAX_VEHICLE_SPEED_CITY:
            return {
                'is_anomaly': True,
                'severity': 'medium',
                'details': f'Unusually high speed detected: {max_speed:.1f} km/h',
                'confidence': min(0.8, max_speed / MAX_VEHICLE_SPEED_CITY)
            }
        
        # Check for sudden stops (potential incident)
        if len(recent_speeds) >= 2:
            speed_drop = recent_speeds[0] - recent_speeds[-1]
            if speed_drop > SUDDEN_STOP_THRESHOLD and recent_speeds[-1] < 1:
                return {
                    'is_anomaly': True,
                    'severity': 'high',
                    'details': f'Sudden stop detected (speed drop: {speed_drop:.1f} km/h)',
                    'confidence': min(0.9, speed_drop / 20)
                }
        
        return {'is_anomaly': False}
        
    except Exception as e:
        logger.error(f"Speed anomaly detection failed: {str(e)}")
        return {'is_anomaly': False}

def calculate_overall_risk(anomalies):
    """Calculate overall risk level based on detected anomalies"""
    if not anomalies:
        return 'low'
    
    high_severity_count = sum(1 for a in anomalies if a['severity'] == 'high')
    medium_severity_count = sum(1 for a in anomalies if a['severity'] == 'medium')
    
    if high_severity_count > 0:
        return 'high'
    elif medium_severity_count > 1:
        return 'high'
    elif medium_severity_count > 0:
        return 'medium'
    else:
        return 'low'

def calculate_confidence_score(anomalies):
    """Calculate overall confidence score"""
    if not anomalies:
        return 0.0
    
    confidences = [a['confidence'] for a in anomalies if 'confidence' in a]
    return np.mean(confidences) if confidences else 0.0

def generate_recommendations(anomalies, tourist_profile):
    """Generate actionable recommendations based on anomalies"""
    recommendations = []
    
    for anomaly in anomalies:
        if anomaly['type'] == 'route_deviation':
            if anomaly['severity'] == 'high':
                recommendations.append({
                    'priority': 'high',
                    'action': 'immediate_contact',
                    'message': 'Contact tourist immediately to verify location and safety'
                })
            else:
                recommendations.append({
                    'priority': 'medium',
                    'action': 'send_notification',
                    'message': 'Send route guidance notification to tourist'
                })
        
        elif anomaly['type'] == 'prolonged_inactivity':
            recommendations.append({
                'priority': 'high',
                'action': 'welfare_check',
                'message': 'Initiate welfare check - tourist may need assistance'
            })
        
        elif anomaly['type'] == 'risky_area':
            recommendations.append({
                'priority': 'high',
                'action': 'safety_alert',
                'message': 'Send safety alert and guidance to exit risky area'
            })
        
        elif anomaly['type'] == 'speed_anomaly':
            if 'sudden stop' in anomaly['details'].lower():
                recommendations.append({
                    'priority': 'high',
                    'action': 'emergency_check',
                    'message': 'Check for potential accident or emergency situation'
                })
    
    # Add general recommendations
    if len(anomalies) > 1:
        recommendations.append({
            'priority': 'high',
            'action': 'assign_patrol',
            'message': 'Consider assigning nearby patrol for physical verification'
        })
    
    return recommendations

@app.route('/predict-risk', methods=['POST'])
def predict_risk():
    """Predict risk level for a given location and time"""
    try:
        data = request.get_json()
        location = data.get('location')
        timestamp = data.get('timestamp', datetime.utcnow().isoformat())
        
        if not location:
            return jsonify({'error': 'Location is required'}), 400
        
        # Use risk assessor model
        risk_prediction = risk_assessor.predict_risk(location, timestamp)
        
        return jsonify({
            'location': location,
            'timestamp': timestamp,
            'risk_level': risk_prediction['level'],
            'risk_score': risk_prediction['score'],
            'factors': risk_prediction['factors'],
            'recommendations': risk_prediction['recommendations']
        })
        
    except Exception as e:
        logger.error(f"Risk prediction failed: {str(e)}")
        return jsonify({'error': 'Prediction failed', 'details': str(e)}), 500

@app.route('/suggest-patrol-routes', methods=['POST'])
def suggest_patrol_routes():
    """Suggest optimal patrol routes based on tourist density and risk factors"""
    try:
        data = request.get_json()
        area_bounds = data.get('area_bounds')
        patrol_units = data.get('patrol_units', 3)
        time_window = data.get('time_window', '2h')
        
        # Use route predictor model
        suggested_routes = route_predictor.suggest_patrol_routes(
            area_bounds, patrol_units, time_window
        )
        
        return jsonify({
            'patrol_routes': suggested_routes,
            'optimization_metrics': {
                'coverage': suggested_routes.get('coverage', 0),
                'efficiency': suggested_routes.get('efficiency', 0)
            }
        })
        
    except Exception as e:
        logger.error(f"Patrol route suggestion failed: {str(e)}")
        return jsonify({'error': 'Route suggestion failed', 'details': str(e)}), 500

if __name__ == '__main__':
    # Initialize ML models on startup
    try:
        logger.info("Initializing ML models...")
        anomaly_detector.load_model()
        risk_assessor.load_model()
        route_predictor.load_model()
        logger.info("✅ All ML models loaded successfully")
    except Exception as e:
        logger.error(f"❌ Failed to load ML models: {str(e)}")
    
    # Start the Flask application
    port = int(os.getenv('PORT', 5000))
    app.run(host='0.0.0.0', port=port, debug=app.config['DEBUG'])