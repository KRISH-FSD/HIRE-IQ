# routes/auth.py — Registration & Login API

from flask import Blueprint, request, jsonify, make_response
from models import db, User, TokenBlocklist, OTPRecord
from flask_bcrypt import Bcrypt
from flask_jwt_extended import (
    create_access_token, create_refresh_token, 
    set_access_cookies, set_refresh_cookies, 
    unset_jwt_cookies, jwt_required, get_jwt, get_jwt_identity
)
from extensions import limiter
from services.email_service import send_otp_email
import re
import random
from google.oauth2 import id_token
from google.auth.transport import requests as google_requests
from flask import current_app, Blueprint, request, jsonify, make_response
from datetime import datetime, timezone, timedelta

auth_bp = Blueprint("auth", __name__)
bcrypt = Bcrypt()

EMAIL_REGEX = re.compile(r"^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$")


# ══════════════════════════════════════════════════════════════════
#  VALIDATION HELPERS
# ══════════════════════════════════════════════════════════════════

def validate_register(data):
    """Validate registration fields. Returns list of error strings."""
    errors = []
    first_name = (data.get("first_name") or "").strip()
    last_name  = (data.get("last_name") or "").strip()
    username   = (data.get("username") or "").strip()
    email      = (data.get("email") or "").strip()
    mobile     = (data.get("mobile") or "").strip()
    password   = data.get("password") or ""

    if not first_name:
        errors.append("First name is required")
    if not last_name:
        errors.append("Last name is required")
    if not username:
        errors.append("Username is required")
    elif len(username) < 3 or not re.match(r"^[a-zA-Z0-9_]+$", username):
        errors.append("Username must be at least 3 characters and contain only letters, numbers, and underscores")

    if not email:
        errors.append("Email is required")
    elif not EMAIL_REGEX.match(email):
        errors.append("Invalid email format")

    if mobile and not re.match(r"^\+?[\d\s\-]{10,15}$", mobile):
        errors.append("Invalid mobile number format")

    if not password:
        errors.append("Password is required")
    elif len(password) < 8:
        errors.append("Password must be at least 8 characters")
    else:
        if not re.search(r"[A-Z]", password):
            errors.append("Password must contain an uppercase letter")
        if not re.search(r"[a-z]", password):
            errors.append("Password must contain a lowercase letter")
        if not re.search(r"\d", password):
            errors.append("Password must contain a digit")
        if not re.search(r"[!@#$%^&*()_+\-=\[\]{};':\"\\|,.<>/?]", password):
            errors.append("Password must contain a special character")

    return errors


def validate_login(data):
    """Validate login fields. Returns list of error strings."""
    errors = []
    if not (data.get("email") or "").strip():
        errors.append("Email is required")
    if not data.get("password"):
        errors.append("Password is required")
    return errors


# ══════════════════════════════════════════════════════════════════
#  OTP REQUEST
# ══════════════════════════════════════════════════════════════════

@auth_bp.route("/request-otp", methods=["POST"])
@limiter.limit("5 per hour") # Prevent OTP spamming
def request_otp():
    """Generates and sends a 6-digit OTP to the user email."""
    data = request.get_json(silent=True) or {}
    email_for_log = data.get('email', 'unknown')
    print(f"📥 RECEIVED OTP REQUEST FOR: {email_for_log}")
    if not data or not data.get("email"):
        print("❌ OTP REQUEST FAILED: Email missing")
        return jsonify({"message": "Email is required"}), 400
    
    email = data["email"].strip().lower()
    
    # Check if user already exists (optional, but good for registration flow)
    if User.query.filter_by(email=email).first():
        return jsonify({"message": "An account with this email already exists"}), 409

    # Generate 6-digit code
    otp_code = str(random.randint(100000, 999999))
    
    # Store in DB (Clean up old ones first for this email)
    OTPRecord.query.filter_by(email=email, purpose="registration").delete()
    
    new_otp = OTPRecord(
        email=email,
        otp_code=otp_code,
        purpose="registration",
        expires_at=datetime.utcnow() + timedelta(minutes=10)
    )
    
    try:
        db.session.add(new_otp)
        db.session.commit()
        
        # Send email — must succeed or we return 500
        sent = send_otp_email(email, otp_code)
        if not sent:
            db.session.delete(new_otp)
            db.session.commit()
            return jsonify({"message": "Failed to send verification email. Please try again later."}), 500
        
        return jsonify({"message": "Verification code sent to your email"}), 200
    except Exception as e:
        db.session.rollback()
        print(f"🔥 OTP Error: {str(e)}")
        return jsonify({"message": "An unexpected error occurred. Please try again later."}), 500


# ══════════════════════════════════════════════════════════════════
#  REGISTER
# ══════════════════════════════════════════════════════════════════

@auth_bp.route("/register", methods=["POST"])
@limiter.limit("3 per hour") # Prevent bot registration
def register():
    data = request.get_json(silent=True)
    if not data:
        return jsonify({"message": "Invalid request body"}), 400

    errors = validate_register(data)
    if errors:
        return jsonify({"message": errors[0]}), 422

    email = data["email"].strip().lower()
    otp_provided = data.get("otp_code")

    if not otp_provided:
        return jsonify({"message": "Verification code is required"}), 400

    # 1. Check if user or username already exists
    if User.query.filter_by(email=email).first():
        return jsonify({"message": "An account with this email already exists"}), 409
    
    username = (data.get("username") or "").strip()
    if User.query.filter_by(username=username).first():
        return jsonify({"message": "Username is already taken"}), 409

    # 2. Verify OTP
    otp_record = OTPRecord.query.filter_by(email=email, otp_code=otp_provided, purpose="registration").first()
    
    if not otp_record:
        return jsonify({"message": "Invalid verification code"}), 400
    
    if otp_record.is_expired():
        db.session.delete(otp_record)
        db.session.commit()
        return jsonify({"message": "Verification code has expired. Please request a new one."}), 400

    # 3. Create User
    try:
        hashed_password = bcrypt.generate_password_hash(data["password"]).decode("utf-8")
        new_user = User(
            first_name=data["first_name"].strip(),
            last_name=data["last_name"].strip(),
            username=username,
            name=f"{data['first_name'].strip()} {data['last_name'].strip()}",
            email=email,
            mobile=data.get("mobile", "").strip(),
            password=hashed_password,
        )
        db.session.add(new_user)
        
        # Cleanup used OTP
        db.session.delete(otp_record)
        
        db.session.commit()
        return jsonify({"message": "Account created successfully"}), 201

    except Exception as e:
        db.session.rollback()
        print(f"🔥 Registration Error: {str(e)}")
        return jsonify({"message": "Registration failed due to a server error. Please try again later."}), 500


# ══════════════════════════════════════════════════════════════════
#  LOGIN
# ══════════════════════════════════════════════════════════════════

@auth_bp.route("/login", methods=["POST"])
@limiter.limit("5 per minute") # Prevent brute force
def login():
    data = request.get_json(silent=True)
    if not data:
        return jsonify({"message": "Invalid request body"}), 400

    errors = validate_login(data)
    if errors:
        return jsonify({"message": errors[0]}), 422

    email = data["email"].strip().lower()

    try:
        user = User.query.filter_by(email=email).first()

        if user and bcrypt.check_password_hash(user.password, data["password"]):
            # Create both access and refresh tokens
            access_token = create_access_token(identity=str(user.id))
            refresh_token = create_refresh_token(identity=str(user.id))
            
            # Use cookies for security
            resp = jsonify({
                "message": "Login successful",
                "user": {
                    "id":    user.id,
                    "name":  user.name,
                    "email": user.email,
                }
            })
            set_access_cookies(resp, access_token)
            set_refresh_cookies(resp, refresh_token)
            return resp, 200

    except Exception as e:
        print(f"🔥 Login Error: {str(e)}")
        return jsonify({"message": "Login failed due to a server error."}), 500


@auth_bp.route("/google", methods=["POST"])
def google_login():
    data = request.get_json(silent=True)
    if not data:
        return jsonify({"message": "Invalid request body"}), 400
        
    token = data.get("token")
    if not token:
        return jsonify({"message": "Google token is required"}), 400
        
    try:
        # Verify the Google token via UserInfo API for access_token support
        import requests as py_requests
        user_info_resp = py_requests.get(
            "https://www.googleapis.com/oauth2/v3/userinfo",
            headers={"Authorization": f"Bearer {token}"}
        )
        
        if user_info_resp.status_code != 200:
            return jsonify({"message": "Invalid Google token or expired"}), 401
            
        id_info = user_info_resp.json()
        
        # Extract user info (name is required in DB)
        email = id_info.get("email")
        if not email:
            return jsonify({"message": "Google account has no email"}), 400
        first_name = id_info.get("given_name") or ""
        last_name = id_info.get("family_name") or ""
        name = (id_info.get("name") or f"{first_name} {last_name}".strip() or email or "Google User").strip()
        
        # Find or create user
        user = User.query.filter_by(email=email).first()
        
        if not user:
            # Create user if it doesn't exist
            # Generate a unique username (sanitize for DB)
            base_username = re.sub(r"[^a-zA-Z0-9_]", "", email.split("@")[0]) or "user"
            username = base_username
            counter = 1
            while User.query.filter_by(username=username).first():
                username = f"{base_username}{counter}"
                counter += 1

            # Generate a random password for Google-only users
            random_password = bcrypt.generate_password_hash(str(random.random())).decode("utf-8")
            
            user = User(
                email=email,
                first_name=first_name,
                last_name=last_name,
                name=name,
                username=username,
                password=random_password
            )
            db.session.add(user)
            db.session.commit()
        
        # Create JWT
        access_token = create_access_token(identity=str(user.id))
        refresh_token = create_refresh_token(identity=str(user.id))
        
        resp = jsonify({
            "message": "Google login successful",
            "user": user.to_dict()
        })
        set_access_cookies(resp, access_token)
        set_refresh_cookies(resp, refresh_token)
        
        return resp, 200
        
    except ValueError as e:
        return jsonify({"message": "Invalid Google token", "error": str(e)}), 401
    except Exception as e:
        db.session.rollback()
        return jsonify({"message": f"Server error during Google login: {str(e)}"}), 500


# ══════════════════════════════════════════════════════════════════
#  REFRESH TOKEN
# ══════════════════════════════════════════════════════════════════

@auth_bp.route("/refresh", methods=["POST"])
@jwt_required(refresh=True)
def refresh():
    identity = get_jwt_identity()
    access_token = create_access_token(identity=identity)
    resp = jsonify({"message": "Token refreshed"})
    set_access_cookies(resp, access_token)
    return resp, 200


# ══════════════════════════════════════════════════════════════════
#  LOGOUT
# ══════════════════════════════════════════════════════════════════

@auth_bp.route("/logout", methods=["POST"])
@jwt_required(optional=True)
def logout():
    try:
        # We try to get the JWT if the user is authenticated
        token = get_jwt()
        if token:
            jti = token.get("jti")
            ttype = token.get("type", "access")
            uid = token.get("sub")
            if jti and uid:
                bl = TokenBlocklist(
                    jti=jti, 
                    type=ttype, 
                    user_id=int(uid), 
                    created_at=datetime.utcnow()
                )
                db.session.add(bl)
                db.session.commit()
    except Exception as e:
        print(f"🔥 LOGOUT ERROR (ignoring and proceeding to clear cookies): {str(e)}")
        db.session.rollback()
    
    # Regardless of potential blocklist errors, always unset cookies
    resp = jsonify({"message": "Logged out successfully"})
    unset_jwt_cookies(resp)
    return resp, 200