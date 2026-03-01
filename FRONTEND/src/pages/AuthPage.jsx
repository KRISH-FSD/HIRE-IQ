import React, { useState, useEffect } from "react";

const AuthForm = ({ isLogin, setIsLogin }) => {
    const [formData, setFormData] = useState({
        name: "",
        email: "",
        password: "",
        confirmPassword: ""
    });

    const [passwordStrength, setPasswordStrength] = useState("");
    const [errors, setErrors] = useState({});

    const handleChange = (e) => {
        const { name, value } = e.target;

        setFormData(prev => ({
            ...prev,
            [name]: value
        }));

        // Clear error while typing
        setErrors(prev => ({
            ...prev,
            [name]: ""
        }));
    };

    // 🔥 Improved Password Strength Logic
    useEffect(() => {
        const password = formData.password;

        if (!password) {
            setPasswordStrength("");
            return;
        }

        let strength = "Weak";

        if (
            password.length >= 8 &&
            /[A-Z]/.test(password) &&
            /\d/.test(password) &&
            /[@$!%*?&]/.test(password)
        ) {
            strength = "Strong";
        } else if (
            password.length >= 6 &&
            /[A-Za-z]/.test(password) &&
            /\d/.test(password)
        ) {
            strength = "Medium";
        }

        setPasswordStrength(strength);
    }, [formData.password]);

    const validateForm = () => {
        const newErrors = {};

        if (!formData.email.includes("@")) {
            newErrors.email = "Enter a valid email";
        }

        if (formData.password.length < 6) {
            newErrors.password = "Minimum 6 characters required";
        }

        if (!isLogin) {
            if (formData.password !== formData.confirmPassword) {
                newErrors.confirmPassword = "Passwords do not match";
            }

            if (!formData.name.trim()) {
                newErrors.name = "Name is required";
            }
        }

        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        if (!validateForm()) return;

        alert(isLogin ? "Login Success UI" : "Signup Success UI");
    };

    return (
        <div className="bg-white w-[420px] p-8 rounded-2xl shadow-2xl">
            <h2 className="text-2xl font-bold text-gray-800 mb-6 text-center">
                {isLogin ? "Welcome Back 👋" : "Create Account 🚀"}
            </h2>

            <form onSubmit={handleSubmit} className="space-y-4">

                {!isLogin && (
                    <div>
                        <label className="text-sm text-gray-600">Full Name</label>
                        <input
                            type="text"
                            name="name"
                            value={formData.name}
                            onChange={handleChange}
                            className="input-style"
                        />
                        {errors.name && <p className="error-text">{errors.name}</p>}
                    </div>
                )}

                <div>
                    <label className="text-sm text-gray-600">Email</label>
                    <input
                        type="email"
                        name="email"
                        value={formData.email}
                        onChange={handleChange}
                        className="input-style"
                    />
                    {errors.email && <p className="error-text">{errors.email}</p>}
                </div>

                <div>
                    <label className="text-sm text-gray-600">Password</label>
                    <input
                        type="password"
                        name="password"
                        value={formData.password}
                        onChange={handleChange}
                        className="input-style"
                    />

                    {/* Strength Indicator */}
                    {passwordStrength && (
                        <p
                            className={`text-sm mt-1 ${passwordStrength === "Strong"
                                    ? "text-green-600"
                                    : passwordStrength === "Medium"
                                        ? "text-yellow-600"
                                        : "text-red-600"
                                }`}
                        >
                            Strength: {passwordStrength}
                        </p>
                    )}

                    {errors.password && <p className="error-text">{errors.password}</p>}
                </div>

                {!isLogin && (
                    <div>
                        <label className="text-sm text-gray-600">Confirm Password</label>
                        <input
                            type="password"
                            name="confirmPassword"
                            value={formData.confirmPassword}
                            onChange={handleChange}
                            className="input-style"
                        />
                        {errors.confirmPassword && (
                            <p className="error-text">{errors.confirmPassword}</p>
                        )}
                    </div>
                )}

                <button
                    type="submit"
                    className="w-full py-3 rounded-lg text-white font-semibold
          bg-gradient-to-r from-purple-600 to-violet-500
          hover:opacity-90 transition"
                >
                    {isLogin ? "Login" : "Sign Up"}
                </button>
            </form>

            <p className="text-sm text-center mt-6 text-gray-600">
                {isLogin ? "Don't have an account?" : "Already have an account?"}{" "}
                <button
                    type="button"
                    onClick={() => setIsLogin(prev => !prev)}
                    className="text-purple-600 font-medium"
                >
                    {isLogin ? "Sign up" : "Login"}
                </button>
            </p>
        </div>
    );
};

export default AuthForm;