import { BrowserRouter as Router, Routes, Route } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import Home from './pages/Home/Home'
import ATSAnalyzer from './pages/ATSAnalyzer/ATSAnalyzer'
import MockInterviewSetup from './pages/MockInterview/MockInterviewSetup'
import InterviewRoom from './pages/MockInterview/InterviewRoom'
import InterviewReport from './pages/MockInterview/InterviewReport'
import InterviewHistory from './pages/MockInterview/InterviewHistory'

function App() {
  return (
    <AuthProvider>
      <Router>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/ats" element={<ATSAnalyzer />} />
          <Route path="/interview" element={<MockInterviewSetup />} />
          <Route path="/interview/room" element={<InterviewRoom />} />
          <Route path="/interview/report/:id" element={<InterviewReport />} />
          <Route path="/interview/history" element={<InterviewHistory />} />
        </Routes>
      </Router>
    </AuthProvider>
  )
}

export default App