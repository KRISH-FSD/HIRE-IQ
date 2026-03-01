// src/components/AuthForm.jsx
import React, { useState } from "react";


const AuthForm = ({ isLogin, setIsLogin }) => {
    const [formData, setFormData] = useState({
        name: "",
        email: "",
        password: ""
    });

    const handleChange = (e) => {
        setFormData({
            ...formData,
            [e.target.name]: e.target.value
        });
    };

    const handleSubmit = (e) => {
        e.preventDefault();

        console.log("Form Data:", formData);
        alert(isLogin ? "Login UI Only" : "Signup UI Only");
    };

    return (
        <div className="bg-white w-[400px] p-8 rounded-2xl shadow-2xl">
            {console.log("isLogin:", isLogin)}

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
                            placeholder="Enter your name"
                            className="w-full mt-1 p-3 border rounded-lg 
              focus:outline-none focus:ring-2 focus:ring-purple-500"
                            required
                        />
                    </div>
                )}

                <div>
                    <label className="text-sm text-gray-600">Email</label>
                    <input
                        type="email"
                        name="email"
                        value={formData.email}
                        onChange={handleChange}
                        placeholder="Enter your email"
                        className="w-full mt-1 p-3 border rounded-lg 
            focus:outline-none focus:ring-2 focus:ring-purple-500"
                        required
                    />
                </div>

                <div>
                    <label className="text-sm text-gray-600">Password</label>
                    <input
                        type="password"
                        name="password"
                        value={formData.password}
                        onChange={handleChange}
                        placeholder="Enter password"
                        className="w-full mt-1 p-3 border rounded-lg 
            focus:outline-none focus:ring-2 focus:ring-purple-500"
                        required
                    />
                </div>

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
                <span
                    onClick={() => setIsLogin(!isLogin)}
                    className="text-purple-600 font-medium cursor-pointer"
                >
                    {isLogin ? "Sign up" : "Login"}
                </span>
            </p>

        </div>
    );
};

export default AuthForm;