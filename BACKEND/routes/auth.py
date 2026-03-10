# routes/auth.py — Registration & Login API

from flask import Blueprint, request, jsonify
from models import db, User
from flask_bcrypt import Bcrypt
from flask_jwt_extended import create_access_token
import re

auth_bp = Blueprint("auth", __name__)
bcrypt = Bcrypt()

EMAIL_REGEX = re.compile(r"^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$")


# ══════════════════════════════════════════════════════════════════
#  VALIDATION HELPERS
# ══════════════════════════════════════════════════════════════════

def validate_register(data):
    """Validate registration fields. Returns list of error strings."""
    errors = []
    name     = (data.get("name") or "").strip()
    email    = (data.get("email") or "").strip()
    password = data.get("password") or ""

    if not name or len(name) < 2:
        errors.append("Name must be at least 2 characters")

    if not email:
        errors.append("Email is required")
    elif not EMAIL_REGEX.match(email):
        errors.append("Invalid email format")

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
#  REGISTER
# ══════════════════════════════════════════════════════════════════

@auth_bp.route("/register", methods=["POST"])
def register():
    data = request.get_json(silent=True)
    if not data:
        return jsonify({"message": "Invalid request body"}), 400

    errors = validate_register(data)
    if errors:
        return jsonify({"message": errors[0]}), 422

    email = data["email"].strip().lower()

    if User.query.filter_by(email=email).first():
        return jsonify({"message": "An account with this email already exists"}), 409

    try:
        hashed_password = bcrypt.generate_password_hash(data["password"]).decode("utf-8")
        new_user = User(
            name=data["name"].strip(),
            email=email,
            password=hashed_password,
        )
        db.session.add(new_user)
        db.session.commit()
        return jsonify({"message": "Account created successfully"}), 201

    except Exception:
        db.session.rollback()
        return jsonify({"message": "Registration failed. Please try again."}), 500


# ══════════════════════════════════════════════════════════════════
#  LOGIN
# ══════════════════════════════════════════════════════════════════

@auth_bp.route("/login", methods=["POST"])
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
            token = create_access_token(identity=str(user.id))
            return jsonify({
                "access_token": token,
                "user": {
                    "id":    user.id,
                    "name":  user.name,
                    "email": user.email,
                },
            }), 200

        return jsonify({"message": "Invalid email or password"}), 401

    except Exception:
        return jsonify({"message": "Login failed. Please try again."}), 500