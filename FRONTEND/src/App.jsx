import { BrowserRouter as Router, Routes, Route } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import Home from './pages/Home/Home'
import ATSAnalyzer from './pages/ATSAnalyzer/ATSAnalyzer'

function App() {
  return (
    <AuthProvider>
      <Router>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/ats" element={<ATSAnalyzer />} />
        </Routes>
      </Router>
    </AuthProvider>
  )
}

export default App