
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom'
import Home from './pages/Home/Home'
import ATSAnalyzer from './pages/ATSAnalyzer/ATSAnalyzer'

function App() {

  return (
    <Router>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/ats" element={<ATSAnalyzer />} />
      </Routes>
    </Router>
  )
}

export default App
