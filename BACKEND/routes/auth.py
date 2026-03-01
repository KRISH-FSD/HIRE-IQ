from flask import Blueprint, request, jsonify
from models import db, User            # import db (database connection) and User (table model)
from flask_bcrypt import Bcrypt
from flask_jwt_extended import create_access_token
import re

# Blueprint = a mini Flask app. We register it in app.py under /api/auth.
# This keeps auth code separate from the rest of the app — clean and organized.
auth_bp = Blueprint("auth", __name__)
bcrypt = Bcrypt()


# ─── Helpers ──────────────────────────────────────────────────────────────────
# Regex pattern to validate email format (basic check)
EMAIL_REGEX = re.compile(r"^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$")


def validate_register(data):
    """
    Validates registration input and returns a list of error strings.
    If empty list returned → all inputs are valid.
    """
    errors = []
    name     = (data.get("name") or "").strip()
    email    = (data.get("email") or "").strip()
    password =  data.get("password") or ""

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
    errors = []
    if not (data.get("email") or "").strip():
        errors.append("Email is required")
    if not data.get("password"):
        errors.append("Password is required")
    return errors


# ─── REGISTER ─────────────────────────────────────────────────────────────────
# What happens here:
#   1. Receive name, email, password from frontend
#   2. Validate all inputs
#   3. Check if email is already registered (no duplicates)
#   4. Hash the password using bcrypt (NEVER store plain text passwords!)
#   5. Save the new user row to the users table in MySQL
#   6. Return success response
@auth_bp.route("/register", methods=["POST"])
def register():
    data = request.get_json(silent=True)
    if not data:
        return jsonify({"message": "Invalid request body"}), 400

    # Step 1: Validate inputs
    errors = validate_register(data)
    if errors:
        return jsonify({"message": errors[0]}), 422

    email = data["email"].strip().lower()

    # Step 2: Check if this email is already in the users table
    # User.query.filter_by(email=email) → SELECT * FROM users WHERE email = ?
    if User.query.filter_by(email=email).first():
        return jsonify({"message": "An account with this email already exists"}), 409

    try:
        # Step 3: Hash the password
        # bcrypt turns "MyPass@123" into something like "$2b$12$abc...xyz"
        # Even if the DB is hacked, passwords stay safe
        hashed_password = bcrypt.generate_password_hash(data["password"]).decode("utf-8")

        # Step 4: Create a new User object (this maps to a row in the users table)
        new_user = User(
            name=data["name"].strip(),
            email=email,
            password=hashed_password,
        )

        # Step 5: Add to the session (staging area) and commit (write to MySQL)
        # db.session.add() → queues the INSERT statement
        # db.session.commit() → actually runs the INSERT on MySQL
        db.session.add(new_user)
        db.session.commit()

        return jsonify({"message": "Account created successfully"}), 201

    except Exception as e:
        # If anything goes wrong, rollback cancels the pending changes
        db.session.rollback()
        return jsonify({"message": "Registration failed. Please try again."}), 500


# ─── LOGIN ────────────────────────────────────────────────────────────────────
# What happens here:
#   1. Receive email and password from frontend
#   2. Find the user in the users table by email
#   3. Compare the entered password with the stored bcrypt hash
#   4. If matched → generate a JWT access token and send it back
#   5. Frontend stores this token and sends it on every future request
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
        # Step 1: Fetch the user row from MySQL by email
        # This runs: SELECT * FROM users WHERE email = ? LIMIT 1
        user = User.query.filter_by(email=email).first()

        # Step 2: check_password_hash compares plain password with stored hash
        if user and bcrypt.check_password_hash(user.password, data["password"]):

            # Step 3: Create a JWT token with the user's ID as the identity.
            # The frontend will store this token and send it in the Authorization header
            # on every protected request so we know which user is making the request.
            token = create_access_token(identity=str(user.id))

            return jsonify({
                "access_token": token,
                "user": {
                    "id": user.id,
                    "name": user.name,
                    "email": user.email,
                },
            }), 200

        # Wrong email or wrong password — same message for security
        return jsonify({"message": "Invalid email or password"}), 401

    except Exception:
        return jsonify({"message": "Login failed. Please try again."}), 500