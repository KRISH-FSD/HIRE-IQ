import { BrowserRouter as Router, Routes, Route } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import { ThemeProvider } from './context/ThemeContext'
import Home from './pages/Home/Home'
import ATSAnalyzer from './pages/ATSAnalyzer/ATSAnalyzer'
import MockInterviewSetup from './pages/MockInterview/MockInterviewSetup'
import InterviewRoom from './pages/MockInterview/InterviewRoom'
import InterviewReport from './pages/MockInterview/InterviewReport'
import InterviewHistory from './pages/MockInterview/InterviewHistory'
import FakeJobDetectorPage from "./pages/FakeJobDetector";
import AuthPage from './pages/AuthPage'
import RoadmapGenerator from "./pages/RoadmapGenerator/RoadmapGenerator";
import Dashboard from "./pages/Dashboard/Dashboard";
import ScrollIndicator from './components/ScrollIndicator/ScrollIndicator';
import ProtectedRoute from './components/ProtectedRoute';
import AboutPage from './pages/AboutPage';
import PrivacyPolicyPage from './pages/PrivacyPolicyPage';

function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <Router>
          <Routes>
            <Route path="/" element={<Home />} />
            
            {/* Protected Routes */}
            <Route path="/ats" element={<ProtectedRoute><ATSAnalyzer /></ProtectedRoute>} />
            <Route path="/interview" element={<ProtectedRoute><MockInterviewSetup /></ProtectedRoute>} />
            <Route path="/interview/room" element={<ProtectedRoute><InterviewRoom /></ProtectedRoute>} />
            <Route path="/interview/report/:id" element={<ProtectedRoute><InterviewReport /></ProtectedRoute>} />
            <Route path="/interview/history" element={<ProtectedRoute><InterviewHistory /></ProtectedRoute>} />
            <Route path="/fake-job-detector" element={<ProtectedRoute><FakeJobDetectorPage /></ProtectedRoute>} />
            <Route path="/roadmap" element={<ProtectedRoute><RoadmapGenerator /></ProtectedRoute>} />
            <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
            
            <Route path="/login" element={<AuthPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
          </Routes>
        </Router>
      </AuthProvider>
    </ThemeProvider>
  )
}

export default App
