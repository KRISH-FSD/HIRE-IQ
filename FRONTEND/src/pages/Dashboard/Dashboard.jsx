import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { 
  FileText, 
  Video, 
  Map, 
  ShieldAlert, 
  TrendingUp, 
  Activity, 
  ChevronRight,
  Plus,
  Layout,
  Clock,
  ArrowUpRight
} from 'lucide-react';
import { 
  AreaChart, Area, XAxis, YAxis, CartesianGrid, 
  Tooltip, ResponsiveContainer, BarChart, Bar 
} from 'recharts';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import './Dashboard.css';

const Dashboard = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    atsCount: 0,
    interviewCount: 0,
    roadmapCount: 0,
    jobScansCount: 0,
    avgAtsScore: 0,
    avgInterviewScore: 0
  });
  const [activities, setActivities] = useState([]);
  const [chartData, setChartData] = useState([]);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      
      const [atsRes, mockRes, roadmapRes, jobRes] = await Promise.allSettled([
        api.get('/api/ats/history'),
        api.get('/api/mock/history'),
        api.get('/api/roadmap/history'),
        api.get('/api/fake-job/history')
      ]);

      const atsData = atsRes.status === 'fulfilled' ? atsRes.value.data : [];
      const mockData = mockRes.status === 'fulfilled' ? mockRes.value.data.sessions : [];
      const roadmapData = roadmapRes.status === 'fulfilled' ? roadmapRes.value.data : [];
      const jobData = jobRes.status === 'fulfilled' ? jobRes.value.data : [];

      // Calculate Stats
      const avgAts = atsData.length > 0 
        ? (atsData.reduce((acc, curr) => acc + (curr.ats_score || 0), 0) / atsData.length).toFixed(1)
        : 0;
      
      const avgMock = mockData.length > 0
        ? (mockData.reduce((acc, curr) => acc + (curr.total_score || 0), 0) / mockData.length).toFixed(1)
        : 0;

      setStats({
        atsCount: atsData.length,
        interviewCount: mockData.length,
        roadmapCount: roadmapData.length,
        jobScansCount: jobData.length,
        avgAtsScore: avgAts,
        avgInterviewScore: avgMock
      });

      // Combine for Activity Feed
      const combined = [
        ...atsData.map(item => ({
          id: `ats-${item.id}`,
          type: 'ATS',
          title: 'Resume Analyzed',
          desc: item.resume_filename,
          score: item.ats_score,
          date: new Date(item.created_at),
          raw: item
        })),
        ...mockData.map(item => ({
          id: `mock-${item.id}`,
          type: 'INTERVIEW',
          title: 'Mock Interview',
          desc: item.job_role,
          score: item.total_score,
          date: new Date(item.created_at),
          raw: item
        })),
        ...roadmapData.map(item => ({
          id: `roadmap-${item.id}`,
          type: 'ROADMAP',
          title: 'New Roadmap',
          desc: item.target_role,
          score: item.confidence_score,
          date: new Date(item.created_at),
          raw: item
        })),
        ...jobData.map(item => ({
          id: `job-${item.sessionId}`,
          type: 'JOB_SCAN',
          title: 'Job Scan',
          desc: item.jobTitle || 'Job Analysis',
          score: item.riskScore,
          date: new Date(item.createdAt),
          raw: item
        }))
      ]
      .sort((a, b) => b.date - a.date)
      .slice(0, 8);

      setActivities(combined);

      // Prepare Chart Data (last 7 analyses)
      const graphData = combined.slice(0, 7).reverse().map(item => ({
        name: new Date(item.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        score: item.score
      }));
      setChartData(graphData);

    } catch (err) {
      console.error('Failed to fetch dashboard data', err);
    } finally {
      setLoading(false);
    }
  };

  const getBadgeClass = (score, type) => {
    if (type === 'JOB_SCAN') {
      return score < 30 ? 'badge-success' : score < 60 ? 'badge-warning' : 'badge-danger';
    }
    return score > 75 ? 'badge-success' : score > 50 ? 'badge-warning' : 'badge-danger';
  };

  if (loading) {
    return (
      <div className="dashboard-container">
        <div className="dashboard-loading">
          <div className="loader-glow"></div>
          <p>Analyzing your progress...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="dashboard-container">
      <div className="dashboard-content">
        
        {/* Header */}
        <header className="dashboard-header">
          <div className="welcome-section">
            <h1>Welcome back, {user?.name?.split(' ')[0] || 'Member'}</h1>
            <p>Here's what's happening with your career journey today.</p>
          </div>
          <div className="header-actions">
            <button className="btn-primary" onClick={() => navigate('/ats')}>
              <Plus size={18} /> New Analysis
            </button>
          </div>
        </header>

        {/* Stats Grid */}
        <div className="stats-grid">
          <div className="stat-card">
            <div className="stat-icon"><FileText size={20} /></div>
            <div className="stat-value">{stats.atsCount}</div>
            <div className="stat-label">Resumes Analyzed</div>
          </div>
          <div className="stat-card">
            <div className="stat-icon"><Video size={20} /></div>
            <div className="stat-value">{stats.interviewCount}</div>
            <div className="stat-label">Mock Interviews</div>
          </div>
          <div className="stat-card">
            <div className="stat-icon" style={{ color: '#fb923c', background: 'rgba(251, 146, 60, 0.1)' }}>
              <TrendingUp size={20} />
            </div>
            <div className="stat-value">{stats.avgAtsScore}%</div>
            <div className="stat-label">Avg. ATS Score</div>
          </div>
          <div className="stat-card">
            <div className="stat-icon" style={{ color: '#38bdf8', background: 'rgba(56, 189, 248, 0.1)' }}>
              <Layout size={20} />
            </div>
            <div className="stat-value">{stats.roadmapCount}</div>
            <div className="stat-label">Roadmaps Created</div>
          </div>
        </div>

        {/* Main Grid */}
        <div className="dashboard-grid">
          
          {/* Recent Activity */}
          <div className="dash-section main-activity">
            <div className="section-head">
              <h2>Recent Activity</h2>
              <button className="text-sm text-emerald-500 hover:underline flex items-center gap-1">
                View All <ChevronRight size={14} />
              </button>
            </div>

            <div className="activity-list">
              {activities.length > 0 ? activities.map(item => (
                <div key={item.id} className="activity-item">
                  <div className="activity-info">
                    <div className="activity-icon-wrap" style={{ 
                      background: item.type === 'ATS' ? 'rgba(16, 185, 129, 0.1)' : 
                                 item.type === 'INTERVIEW' ? 'rgba(245, 158, 11, 0.1)' :
                                 'rgba(56, 189, 248, 0.1)',
                      color: item.type === 'ATS' ? '#10b981' : 
                             item.type === 'INTERVIEW' ? '#f59e0b' : '#0ea5e9'
                    }}>
                      {item.type === 'ATS' ? <FileText size={20} /> : 
                       item.type === 'INTERVIEW' ? <Video size={20} /> : <Map size={20} />}
                    </div>
                    <div className="activity-title">
                      <h4>{item.title}</h4>
                      <p>{item.desc} • {new Date(item.date).toLocaleDateString()}</p>
                    </div>
                  </div>
                  <div className={`activity-badge ${getBadgeClass(item.score, item.type)}`}>
                    {item.type === 'JOB_SCAN' ? (item.score > 50 ? 'High Risk' : 'Safe') : `${item.score}%`}
                  </div>
                </div>
              )) : (
                <div className="p-8 text-center text-gray-500">
                  <Activity size={48} className="mx-auto mb-4 opacity-20" />
                  <p>No activity yet. Start by analyzing your resume!</p>
                </div>
              )}
            </div>

            {chartData.length > 1 && (
              <div className="mt-8 border-t border-white/5 pt-8">
                <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                  <Activity size={18} className="text-emerald-500" /> Performance Trend
                </h3>
                <div className="chart-container">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={chartData}>
                      <defs>
                        <linearGradient id="colorScore" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#10b981" stopOpacity={0.3}/>
                          <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#ffffff08" vertical={false} />
                      <XAxis dataKey="name" stroke="#64748b" fontSize={12} tickLine={false} axisLine={false} />
                      <YAxis stroke="#64748b" fontSize={12} tickLine={false} axisLine={false} />
                      <Tooltip 
                        contentStyle={{ background: '#1e293b', border: '1px solid #ffffff10', borderRadius: '12px' }}
                        itemStyle={{ color: '#10b981' }}
                      />
                      <Area type="monotone" dataKey="score" stroke="#10b981" fillOpacity={1} fill="url(#colorScore)" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}
          </div>

          {/* Quick Tools */}
          <div className="tools-sidebar">
            <h2 className="text-xl font-bold mb-4 px-2">Ready to level up?</h2>
            
            <Link to="/ats" className="tool-card">
              <div className="tool-icon text-emerald-500"><FileText /></div>
              <ChevronRight className="tool-arrow" size={18} />
              <h3>ATS Resume Optimizer</h3>
              <p>Tailor your resume for specific job descriptions.</p>
            </Link>

            <Link to="/interview" className="tool-card">
              <div className="tool-icon text-orange-400"><Video /></div>
              <ChevronRight className="tool-arrow" size={18} />
              <h3>AI Mock Interview</h3>
              <p>Practice with real-time audio and visual feedback.</p>
            </Link>

            <Link to="/roadmap" className="tool-card">
              <div className="tool-icon text-blue-400"><Map /></div>
              <ChevronRight className="tool-arrow" size={18} />
              <h3>Career Roadmap</h3>
              <p>Generate a step-by-step plan for your goal role.</p>
            </Link>

            <Link to="/fake-job-detector" className="tool-card">
              <div className="tool-icon text-red-400"><ShieldAlert /></div>
              <ChevronRight className="tool-arrow" size={18} />
              <h3>Fake Job Detector</h3>
              <p>Protect yourself from professional scams.</p>
            </Link>

            <div className="mt-4 p-6 bg-gradient-to-br from-emerald-500/10 to-blue-500/10 border border-emerald-500/20 rounded-3xl relative overflow-hidden group">
              <div className="relative z-10">
                <h4 className="font-bold mb-2">Pro Tip</h4>
                <p className="text-xs text-gray-400 leading-relaxed">
                  Users with a consistent roadmap progress are 3x more likely to land their target role within 3 months.
                </p>
                <button className="mt-4 text-xs font-bold text-emerald-400 flex items-center gap-1 group-hover:underline">
                  Read more tips <ArrowUpRight size={14} />
                </button>
              </div>
              <div className="absolute -bottom-4 -right-4 text-emerald-500/5 rotate-12 transition-transform group-hover:scale-110">
                <TrendingUp size={120} />
              </div>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
};

export default Dashboard;
