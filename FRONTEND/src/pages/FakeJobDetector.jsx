import FakeJobDetector from "../components/FakeJobDetector/FakeJobDetector";
import React from "react";
import Navbar from "../components/Navbar/Navbar";
import Footer from "../components/Footer/Footer";
function FakeJobDetectorPage() {
    return (
        <div>
            <Navbar />
            <FakeJobDetector />
            <Footer />
        </div>
    );
}

export default FakeJobDetectorPage;