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
import hashlib
import secrets
import uuid
from google.oauth2 import id_token
from google.auth.transport import requests as google_requests
from flask import current_app, Blueprint, request, jsonify, make_response
from datetime import datetime, timezone, timedelta


def _hash_otp(otp_code: str) -> str:
    """SHA-256 hash of OTP for safe DB storage (BUG-08 fix)."""
    return hashlib.sha256(otp_code.encode()).hexdigest()


def _normalize_email(email: str) -> str:
    return (email or "").strip().lower()


def _issue_login_response(user, message="Login successful", status_code=200):
    access_token = create_access_token(identity=str(user.id))
    refresh_token = create_refresh_token(identity=str(user.id))
    resp = jsonify({
        "message": message,
        "user": user.to_dict(),
    })
    set_access_cookies(resp, access_token)
    set_refresh_cookies(resp, refresh_token)
    return resp, status_code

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
    
    email = _normalize_email(data["email"])
    if not EMAIL_REGEX.match(email):
        return jsonify({"message": "Invalid email format"}), 422
    
    # Check if user already exists (optional, but good for registration flow)
    if User.query.filter_by(email=email).first():
        return jsonify({"message": "An account with this email already exists"}), 409

    # Generate 6-digit code
    otp_code = str(random.randint(100000, 999999))

    # BUG-08 FIX: Store a SHA-256 hash, never plaintext
    otp_hash = _hash_otp(otp_code)

    new_otp = OTPRecord(
        email=email,
        otp_code=otp_hash,   # store hash, not raw code
        purpose="registration",
        expires_at=datetime.utcnow() + timedelta(minutes=10)
    )

    try:
        OTPRecord.query.filter_by(email=email, purpose="registration").delete()
        db.session.add(new_otp)
        db.session.flush()

        # Send the real OTP code to the user's email (never the hash)
        email_sent = send_otp_email(email, otp_code)
        if not email_sent:
            db.session.rollback()
            return jsonify({"message": "Failed to send verification email. Check your email service settings and try again."}), 502

        db.session.commit()
        return jsonify({"message": "Verification code sent to your email"}), 200
    except Exception as e:
        print(f"🔥 OTP REQUEST ERROR: {str(e)}")
        db.session.rollback()
        return jsonify({"message": "Failed to send OTP. Try again later."}), 500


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

    email = _normalize_email(data["email"])
    otp_provided = (data.get("otp_code") or "").strip()

    if not otp_provided:
        return jsonify({"message": "Verification code is required"}), 400
    if not re.fullmatch(r"\d{6}", otp_provided):
        return jsonify({"message": "Enter the 6-digit verification code sent to your email"}), 422

    # 1. Check if user or username already exists
    if User.query.filter_by(email=email).first():
        return jsonify({"message": "An account with this email already exists"}), 409
    
    username = (data.get("username") or "").strip()
    if User.query.filter_by(username=username).first():
        return jsonify({"message": "Username is already taken"}), 409

    # 2. Verify OTP — compare against stored hash (BUG-08 fix)
    otp_record = (
        OTPRecord.query
        .filter_by(email=email, purpose="registration")
        .order_by(OTPRecord.created_at.desc())
        .first()
    )

    if not otp_record:
        return jsonify({"message": "Request a new verification code before creating your account"}), 400
    
    if otp_record.is_expired():
        db.session.delete(otp_record)
        db.session.commit()
        return jsonify({"message": "Verification code has expired. Please request a new one."}), 400

    otp_hash_provided = _hash_otp(otp_provided)
    if otp_record.otp_code != otp_hash_provided:
        return jsonify({"message": "Invalid verification code"}), 400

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
        return _issue_login_response(new_user, "Account created successfully", 201)

    except Exception as e:
        db.session.rollback()
        return jsonify({"message": f"Registration failed: {str(e)}"}), 500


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

    email = _normalize_email(data["email"])

    try:
        user = User.query.filter_by(email=email).first()

        if user and bcrypt.check_password_hash(user.password, data["password"]):
            return _issue_login_response(user)

        # BUG-02 FIX: Explicit rejection — previously fell through silently with no response
        return jsonify({"message": "Invalid email or password"}), 401

    except Exception as e:
        return jsonify({"message": f"Login failed: {str(e)}"}), 500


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
        
        # Extract user info
        email = id_info.get("email")
        first_name = id_info.get("given_name", "")
        last_name = id_info.get("family_name", "")
        name = id_info.get("name", "")
        
        # Find or create user
        user = User.query.filter_by(email=email).first()
        
        if not user:
            # Create user if it doesn't exist
            # Generate a unique username
            base_username = email.split("@")[0]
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
        token = get_jwt()
        if token:
            jti = token["jti"]
            ttype = token.get("type", "access")
            uid = token.get("sub")
            if uid:
                bl = TokenBlocklist(
                    jti=jti, 
                    type=ttype, 
                    user_id=int(uid), 
                    created_at=datetime.utcnow()
                )
                db.session.add(bl)
                db.session.commit()
    except Exception as e:
        print(f"🔥 LOGOUT ERROR: {str(e)}")
        db.session.rollback()
    
    resp = jsonify({"message": "Logged out successfully"})
    unset_jwt_cookies(resp)
    return resp, 200


# ══════════════════════════════════════════════════════════════════
#  GUEST LOGIN (temporary unique session)
# ══════════════════════════════════════════════════════════════════

@auth_bp.route("/guest", methods=["POST"])
@limiter.limit("30 per hour")
def guest_login():
    """Create a unique temporary guest account and issue auth cookies."""
    try:
        guest_user = None
        for _ in range(5):
            suffix = uuid.uuid4().hex[:10]
            username = f"guest_{suffix}"
            email = f"{username}@guest.hireiq.local"
            if not User.query.filter((User.username == username) | (User.email == email)).first():
                tag = suffix[:4].upper()
                random_password = bcrypt.generate_password_hash(secrets.token_urlsafe(32)).decode("utf-8")
                guest_user = User(
                    first_name="Guest",
                    last_name=tag,
                    username=username,
                    name=f"Guest {tag}",
                    email=email,
                    mobile="",
                    password=random_password,
                )
                break

        if not guest_user:
            return jsonify({"message": "Could not allocate a unique guest session. Please try again."}), 500

        db.session.add(guest_user)
        db.session.commit()
        return _issue_login_response(guest_user, "Guest session created", 201)
    except Exception as e:
        db.session.rollback()
        return jsonify({"message": f"Guest login failed: {str(e)}"}), 500
