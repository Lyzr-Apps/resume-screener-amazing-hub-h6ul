'use client'

import React, { useState, useRef, useCallback, useEffect } from 'react'
import { callAIAgent, uploadFiles } from '@/lib/aiAgent'
import type { AIAgentResponse } from '@/lib/aiAgent'
import { cn } from '@/lib/utils'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Switch } from '@/components/ui/switch'
import { Skeleton } from '@/components/ui/skeleton'
import { Checkbox } from '@/components/ui/checkbox'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Progress } from '@/components/ui/progress'
import { FiSearch, FiCalendar, FiUsers, FiFileText, FiUpload, FiCheck, FiChevronDown, FiChevronUp, FiX, FiClock, FiMail, FiStar, FiClipboard, FiAlertCircle, FiExternalLink, FiTrash2, FiActivity, FiAward, FiBookOpen, FiBriefcase, FiUser, FiCheckCircle } from 'react-icons/fi'

// ---- Agent IDs ----
const RESUME_SCREENING_AGENT_ID = '699fe6b97bf6b852202382f8'
const INTERVIEW_SCHEDULER_AGENT_ID = '699fe6cdc9a21920fe894834'

// ---- TypeScript Interfaces ----
interface Candidate {
  name: string
  email: string
  score: number
  matched_skills: string[]
  skill_gaps: string[]
  experience_years: number
  education: string
  rationale: string
  selected?: boolean
}

interface ScreeningResult {
  candidates: Candidate[]
  summary: string
  total_candidates: number
}

interface ScheduledInterview {
  candidate_name: string
  candidate_email: string
  interview_date: string
  interview_time: string
  duration_minutes: number
  hiring_manager_email: string
  calendar_link: string
  status: string
}

interface SchedulingResult {
  scheduled_interviews: ScheduledInterview[]
  message: string
  total_scheduled: number
}

interface HistoryEntry {
  id: string
  jobTitle: string
  candidatesScreened: number
  interviewsScheduled: number
  date: string
  status: 'Screened' | 'Scheduled' | 'Completed'
  candidates: Candidate[]
  interviews: ScheduledInterview[]
}

interface UploadedFileInfo {
  name: string
  size: number
  assetId?: string
}

// ---- Sample Data ----
const SAMPLE_CANDIDATES: Candidate[] = [
  {
    name: 'Sarah Chen',
    email: 'sarah.chen@email.com',
    score: 92,
    matched_skills: ['React', 'TypeScript', 'Node.js', 'PostgreSQL', 'AWS'],
    skill_gaps: ['Kubernetes'],
    experience_years: 6,
    education: 'M.S. Computer Science, Stanford University',
    rationale: 'Excellent full-stack experience with strong frontend expertise. Deep knowledge of React and TypeScript with production-grade applications. Minor gap in container orchestration.',
    selected: false,
  },
  {
    name: 'Marcus Johnson',
    email: 'marcus.j@email.com',
    score: 78,
    matched_skills: ['React', 'JavaScript', 'Python', 'Docker'],
    skill_gaps: ['TypeScript', 'AWS', 'PostgreSQL'],
    experience_years: 4,
    education: 'B.S. Software Engineering, Georgia Tech',
    rationale: 'Solid frontend developer transitioning to full-stack. Good foundational skills but needs ramp-up on TypeScript and cloud infrastructure.',
    selected: false,
  },
  {
    name: 'Priya Patel',
    email: 'priya.patel@email.com',
    score: 85,
    matched_skills: ['TypeScript', 'React', 'Node.js', 'MongoDB', 'Docker', 'AWS'],
    skill_gaps: ['PostgreSQL'],
    experience_years: 5,
    education: 'B.Tech Computer Science, IIT Bombay',
    rationale: 'Strong full-stack candidate with excellent cloud and containerization skills. Uses MongoDB primarily, would need transition to PostgreSQL.',
    selected: false,
  },
  {
    name: 'Alex Rivera',
    email: 'alex.rivera@email.com',
    score: 55,
    matched_skills: ['JavaScript', 'HTML/CSS'],
    skill_gaps: ['React', 'TypeScript', 'Node.js', 'AWS', 'PostgreSQL'],
    experience_years: 2,
    education: 'Coding Bootcamp, General Assembly',
    rationale: 'Junior developer with limited experience in the required technology stack. Would require significant mentoring and training to meet role expectations.',
    selected: false,
  },
]

const SAMPLE_INTERVIEWS: ScheduledInterview[] = [
  {
    candidate_name: 'Sarah Chen',
    candidate_email: 'sarah.chen@email.com',
    interview_date: '2026-03-05',
    interview_time: '10:00 AM',
    duration_minutes: 45,
    hiring_manager_email: 'hiring@company.com',
    calendar_link: 'https://calendar.google.com/event/abc123',
    status: 'Confirmed',
  },
  {
    candidate_name: 'Priya Patel',
    candidate_email: 'priya.patel@email.com',
    interview_date: '2026-03-05',
    interview_time: '2:00 PM',
    duration_minutes: 45,
    hiring_manager_email: 'hiring@company.com',
    calendar_link: 'https://calendar.google.com/event/def456',
    status: 'Confirmed',
  },
]

const SAMPLE_HISTORY: HistoryEntry[] = [
  {
    id: 'hist-001',
    jobTitle: 'Senior Full-Stack Engineer',
    candidatesScreened: 4,
    interviewsScheduled: 2,
    date: '2026-02-25',
    status: 'Scheduled',
    candidates: SAMPLE_CANDIDATES,
    interviews: SAMPLE_INTERVIEWS,
  },
  {
    id: 'hist-002',
    jobTitle: 'Frontend Developer',
    candidatesScreened: 6,
    interviewsScheduled: 3,
    date: '2026-02-20',
    status: 'Completed',
    candidates: [],
    interviews: [],
  },
]

// ---- Response Parsing ----
function parseAgentResponse(result: AIAgentResponse): any {
  if (!result.success) return null

  const response = result.response

  // Try direct result access first
  if (response?.result && typeof response.result === 'object') {
    if (response.result.candidates || response.result.scheduled_interviews) {
      return response.result
    }
    if (response.result.result && typeof response.result.result === 'object') {
      if (response.result.result.candidates || response.result.result.scheduled_interviews) {
        return response.result.result
      }
    }
  }

  // Try parsing from raw_response if available
  if (result.raw_response) {
    try {
      const parsed = JSON.parse(result.raw_response)
      if (parsed?.candidates || parsed?.scheduled_interviews) {
        return parsed
      }
    } catch {
      // Not JSON
    }
  }

  // Try parsing result.text if it's a JSON string
  if (response?.result?.text && typeof response.result.text === 'string') {
    try {
      const parsed = JSON.parse(response.result.text)
      if (parsed?.candidates || parsed?.scheduled_interviews) {
        return parsed
      }
    } catch {
      // Not JSON
    }
  }

  // Try response.message
  if (response?.message && typeof response.message === 'string') {
    try {
      const parsed = JSON.parse(response.message)
      if (parsed?.candidates || parsed?.scheduled_interviews) {
        return parsed
      }
    } catch {
      // Not JSON
    }
  }

  return response?.result || null
}

// ---- Markdown Renderer ----
function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return <h4 key={i} className="font-semibold text-sm mt-3 mb-1">{line.slice(4)}</h4>
        if (line.startsWith('## '))
          return <h3 key={i} className="font-semibold text-base mt-3 mb-1">{line.slice(3)}</h3>
        if (line.startsWith('# '))
          return <h2 key={i} className="font-bold text-lg mt-4 mb-2">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* '))
          return <li key={i} className="ml-4 list-disc text-sm">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line))
          return <li key={i} className="ml-4 list-decimal text-sm">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm">{formatInline(line)}</p>
      })}
    </div>
  )
}

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? <strong key={i} className="font-semibold">{part}</strong> : part
  )
}

// ---- Score Badge ----
function ScoreBadge({ score }: { score: number }) {
  const colorClass = score >= 80
    ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
    : score >= 60
    ? 'bg-amber-100 text-amber-800 border-amber-300'
    : 'bg-red-100 text-red-800 border-red-300'
  return (
    <span className={cn('inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold border', colorClass)}>
      <FiStar className="w-3 h-3" />
      {score}/100
    </span>
  )
}

// ---- Status Badge ----
function StatusBadge({ status }: { status: string }) {
  const lower = status.toLowerCase()
  const colorClass = lower === 'scheduled' || lower === 'confirmed'
    ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
    : lower === 'screened'
    ? 'bg-blue-100 text-blue-800 border-blue-300'
    : lower === 'completed'
    ? 'bg-gray-100 text-gray-600 border-gray-300'
    : lower === 'pending'
    ? 'bg-amber-100 text-amber-800 border-amber-300'
    : 'bg-gray-100 text-gray-600 border-gray-300'
  return (
    <span className={cn('inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border', colorClass)}>
      {status}
    </span>
  )
}

// ---- Loading Skeleton for Candidates ----
function CandidateSkeleton() {
  return (
    <div className="space-y-4">
      {[1, 2, 3].map((i) => (
        <Card key={i} className="backdrop-blur-[16px] bg-white/75 border border-white/[0.18] shadow-md rounded-xl">
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-4">
              <Skeleton className="h-6 w-40" />
              <Skeleton className="h-6 w-20 rounded-full" />
            </div>
            <div className="flex gap-2 mb-3">
              <Skeleton className="h-5 w-16 rounded-full" />
              <Skeleton className="h-5 w-20 rounded-full" />
              <Skeleton className="h-5 w-14 rounded-full" />
            </div>
            <Skeleton className="h-4 w-full mb-2" />
            <Skeleton className="h-4 w-3/4" />
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

// ---- Sidebar Nav Item ----
function NavItem({ icon, label, active, onClick }: { icon: React.ReactNode; label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all duration-200',
        active
          ? 'bg-primary text-primary-foreground shadow-md'
          : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
      )}
    >
      {icon}
      <span>{label}</span>
    </button>
  )
}

// ---- Agent Info Panel ----
function AgentInfoPanel({ activeAgentId }: { activeAgentId: string | null }) {
  const agents = [
    { id: RESUME_SCREENING_AGENT_ID, name: 'Resume Screening Agent', purpose: 'Analyzes resumes against JD, scores candidates' },
    { id: INTERVIEW_SCHEDULER_AGENT_ID, name: 'Interview Scheduler Agent', purpose: 'Books interviews via Google Calendar' },
  ]
  return (
    <Card className="backdrop-blur-[16px] bg-white/75 border border-white/[0.18] shadow-md rounded-xl">
      <CardHeader className="pb-3">
        <CardTitle className="text-sm flex items-center gap-2">
          <FiActivity className="w-4 h-4 text-primary" />
          AI Agents
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {agents.map((agent) => (
          <div key={agent.id} className="flex items-center gap-2 text-xs">
            <span className={cn(
              'w-2 h-2 rounded-full flex-shrink-0',
              activeAgentId === agent.id ? 'bg-emerald-500 animate-pulse' : 'bg-gray-300'
            )} />
            <div className="min-w-0">
              <p className="font-medium truncate">{agent.name}</p>
              <p className="text-muted-foreground truncate">{agent.purpose}</p>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}

// ---- ErrorBoundary ----
class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button
              onClick={() => this.setState({ hasError: false, error: '' })}
              className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm"
            >
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ========================================
// MAIN PAGE
// ========================================
export default function Page() {
  // ---- Navigation State ----
  const [activeSection, setActiveSection] = useState<'screen' | 'review' | 'history'>('screen')
  const [sampleDataOn, setSampleDataOn] = useState(false)

  // ---- Screening State ----
  const [jobDescription, setJobDescription] = useState('')
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFileInfo[]>([])
  const [assetIds, setAssetIds] = useState<string[]>([])
  const [isUploading, setIsUploading] = useState(false)
  const [isScreening, setIsScreening] = useState(false)
  const [screeningError, setScreeningError] = useState<string | null>(null)
  const [candidates, setCandidates] = useState<Candidate[]>([])
  const [screeningSummary, setScreeningSummary] = useState('')
  const [isDragOver, setIsDragOver] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // ---- Scheduling State ----
  const [hiringManagerEmail, setHiringManagerEmail] = useState('')
  const [interviewDuration, setInterviewDuration] = useState('45')
  const [isScheduling, setIsScheduling] = useState(false)
  const [schedulingError, setSchedulingError] = useState<string | null>(null)
  const [scheduledInterviews, setScheduledInterviews] = useState<ScheduledInterview[]>([])
  const [schedulingMessage, setSchedulingMessage] = useState('')

  // ---- History State ----
  const [history, setHistory] = useState<HistoryEntry[]>([])
  const [selectedHistoryEntry, setSelectedHistoryEntry] = useState<HistoryEntry | null>(null)

  // ---- Agent Activity ----
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)

  // ---- Date state for hydration safety ----
  const [currentDate, setCurrentDate] = useState('')
  useEffect(() => {
    setCurrentDate(new Date().toISOString().split('T')[0])
  }, [])

  // Derive data based on sample toggle
  const displayCandidates = sampleDataOn && candidates.length === 0 ? SAMPLE_CANDIDATES : candidates
  const displayInterviews = sampleDataOn && scheduledInterviews.length === 0 ? SAMPLE_INTERVIEWS : scheduledInterviews
  const displayHistory = sampleDataOn && history.length === 0 ? SAMPLE_HISTORY : history
  const displaySummary = sampleDataOn && !screeningSummary
    ? 'Analyzed 4 candidates for Senior Full-Stack Engineer role. Top candidate Sarah Chen scored 92/100 with excellent React and TypeScript skills. 2 strong candidates recommended for interviews.'
    : screeningSummary

  // ---- File Upload Handler ----
  const handleFileUpload = useCallback(async (files: FileList | File[]) => {
    const fileArray = Array.from(files)
    const validFiles = fileArray.filter((f) => {
      const ext = f.name.toLowerCase()
      return ext.endsWith('.pdf') || ext.endsWith('.docx') || ext.endsWith('.doc')
    })
    if (validFiles.length === 0) {
      setScreeningError('Please upload PDF or DOCX files only.')
      return
    }
    setIsUploading(true)
    setScreeningError(null)
    try {
      const result = await uploadFiles(validFiles)
      if (result.success) {
        const newFiles: UploadedFileInfo[] = validFiles.map((f, idx) => ({
          name: f.name,
          size: f.size,
          assetId: Array.isArray(result.asset_ids) ? result.asset_ids[idx] : undefined,
        }))
        setUploadedFiles((prev) => [...prev, ...newFiles])
        setAssetIds((prev) => [...prev, ...(Array.isArray(result.asset_ids) ? result.asset_ids : [])])
      } else {
        setScreeningError(result.error || result.message || 'Upload failed.')
      }
    } catch (err: any) {
      setScreeningError(err?.message || 'File upload failed.')
    } finally {
      setIsUploading(false)
    }
  }, [])

  const removeFile = (index: number) => {
    setUploadedFiles((prev) => prev.filter((_, i) => i !== index))
    setAssetIds((prev) => prev.filter((_, i) => i !== index))
  }

  // ---- Drag & Drop ----
  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragOver(true)
  }, [])

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragOver(false)
  }, [])

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragOver(false)
    if (e.dataTransfer.files?.length > 0) {
      handleFileUpload(e.dataTransfer.files)
    }
  }, [handleFileUpload])

  // ---- Screen & Rank Handler ----
  const handleScreenAndRank = async () => {
    if (!jobDescription.trim()) {
      setScreeningError('Please enter a job description.')
      return
    }
    if (assetIds.length === 0) {
      setScreeningError('Please upload at least one resume.')
      return
    }

    setIsScreening(true)
    setScreeningError(null)
    setActiveAgentId(RESUME_SCREENING_AGENT_ID)

    const message = `Job Description:\n${jobDescription.trim()}\n\nPlease analyze the uploaded resumes against this job description. Score each candidate on skills match (0-100), identify matched skills and gaps, and return a ranked list.`

    try {
      const result = await callAIAgent(message, RESUME_SCREENING_AGENT_ID, { assets: assetIds })
      const parsed = parseAgentResponse(result)

      if (parsed && Array.isArray(parsed.candidates)) {
        const parsedCandidates: Candidate[] = parsed.candidates.map((c: any) => ({
          name: c?.name ?? 'Unknown',
          email: c?.email ?? '',
          score: typeof c?.score === 'number' ? c.score : 0,
          matched_skills: Array.isArray(c?.matched_skills) ? c.matched_skills : [],
          skill_gaps: Array.isArray(c?.skill_gaps) ? c.skill_gaps : [],
          experience_years: typeof c?.experience_years === 'number' ? c.experience_years : 0,
          education: c?.education ?? '',
          rationale: c?.rationale ?? '',
          selected: false,
        }))
        // Sort by score descending
        parsedCandidates.sort((a, b) => b.score - a.score)
        setCandidates(parsedCandidates)
        setScreeningSummary(parsed.summary ?? '')

        // Add to history
        const jdFirstLine = jobDescription.trim().split('\n')[0].slice(0, 60)
        const entry: HistoryEntry = {
          id: `hist-${Date.now()}`,
          jobTitle: jdFirstLine || 'Untitled Position',
          candidatesScreened: parsedCandidates.length,
          interviewsScheduled: 0,
          date: currentDate || new Date().toISOString().split('T')[0],
          status: 'Screened',
          candidates: parsedCandidates,
          interviews: [],
        }
        setHistory((prev) => [entry, ...prev])

        // Auto-switch to review tab
        setActiveSection('review')
      } else {
        setScreeningError('Could not parse screening results. The agent returned an unexpected format.')
      }
    } catch (err: any) {
      setScreeningError(err?.message || 'Screening failed. Please try again.')
    } finally {
      setIsScreening(false)
      setActiveAgentId(null)
    }
  }

  // ---- Toggle Candidate Selection ----
  const toggleCandidateSelection = (index: number) => {
    const source = displayCandidates === SAMPLE_CANDIDATES ? 'sample' : 'real'
    if (source === 'sample') {
      // For sample data, we need a local override
      setCandidates(SAMPLE_CANDIDATES.map((c, i) => ({
        ...c,
        selected: i === index ? !c.selected : c.selected,
      })))
    } else {
      setCandidates((prev) =>
        prev.map((c, i) => (i === index ? { ...c, selected: !c.selected } : c))
      )
    }
  }

  // For display, if we are showing sample data but user toggled some, merge
  const effectiveCandidates = candidates.length > 0 ? candidates : (sampleDataOn ? SAMPLE_CANDIDATES : [])

  // ---- Schedule Interviews Handler ----
  const handleScheduleInterviews = async () => {
    const selected = effectiveCandidates.filter((c) => c.selected)
    if (selected.length === 0) {
      setSchedulingError('Please select at least one candidate to schedule.')
      return
    }
    if (!hiringManagerEmail.trim()) {
      setSchedulingError('Please enter the hiring manager email.')
      return
    }

    setIsScheduling(true)
    setSchedulingError(null)
    setActiveAgentId(INTERVIEW_SCHEDULER_AGENT_ID)

    const candidateList = selected.map((c) => `- ${c.name} (${c.email})`).join('\n')
    const message = `Please schedule interviews for the following candidates with the hiring manager.\n\nHiring Manager Email: ${hiringManagerEmail.trim()}\nInterview Duration: ${interviewDuration} minutes\n\nCandidates to schedule:\n${candidateList}\n\nPlease find available slots and book the interviews.`

    try {
      const result = await callAIAgent(message, INTERVIEW_SCHEDULER_AGENT_ID)
      const parsed = parseAgentResponse(result)

      if (parsed && Array.isArray(parsed.scheduled_interviews)) {
        const interviews: ScheduledInterview[] = parsed.scheduled_interviews.map((si: any) => ({
          candidate_name: si?.candidate_name ?? 'Unknown',
          candidate_email: si?.candidate_email ?? '',
          interview_date: si?.interview_date ?? '',
          interview_time: si?.interview_time ?? '',
          duration_minutes: typeof si?.duration_minutes === 'number' ? si.duration_minutes : parseInt(interviewDuration),
          hiring_manager_email: si?.hiring_manager_email ?? hiringManagerEmail,
          calendar_link: si?.calendar_link ?? '',
          status: si?.status ?? 'Scheduled',
        }))
        setScheduledInterviews(interviews)
        setSchedulingMessage(parsed.message ?? 'Interviews scheduled successfully.')

        // Update history
        setHistory((prev) => {
          if (prev.length === 0) return prev
          const updated = [...prev]
          updated[0] = {
            ...updated[0],
            interviewsScheduled: interviews.length,
            status: 'Scheduled',
            interviews: interviews,
          }
          return updated
        })
      } else {
        // If the response doesn't have scheduled_interviews, check for a text message
        const msg = parsed?.message || result?.response?.message || 'Scheduling completed but response format was unexpected.'
        setSchedulingMessage(msg)
      }
    } catch (err: any) {
      setSchedulingError(err?.message || 'Scheduling failed. Please try again.')
    } finally {
      setIsScheduling(false)
      setActiveAgentId(null)
    }
  }

  // ---- Render Screening Section ----
  function renderScreeningSection() {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-bold mb-1">Screen & Rank Candidates</h2>
          <p className="text-muted-foreground text-sm">Upload resumes and a job description to automatically screen and rank candidates.</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
          {/* Job Description - 60% */}
          <div className="lg:col-span-3">
            <Card className="backdrop-blur-[16px] bg-white/75 border border-white/[0.18] shadow-md rounded-xl h-full">
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <FiFileText className="w-4 h-4 text-primary" />
                  Job Description
                </CardTitle>
                <CardDescription>Paste the full job description for the position you are hiring for.</CardDescription>
              </CardHeader>
              <CardContent>
                <Textarea
                  placeholder="e.g. We are looking for a Senior Full-Stack Engineer with 5+ years of experience in React, TypeScript, Node.js, and PostgreSQL. The ideal candidate will have experience with cloud infrastructure (AWS), containerization (Docker/Kubernetes), and CI/CD pipelines..."
                  className="min-h-[260px] resize-none text-sm"
                  value={sampleDataOn && !jobDescription ? 'We are looking for a Senior Full-Stack Engineer with 5+ years of experience in React, TypeScript, Node.js, and PostgreSQL. The ideal candidate will have experience with cloud infrastructure (AWS), containerization (Docker/Kubernetes), and CI/CD pipelines. Strong problem-solving skills and excellent communication abilities are required.' : jobDescription}
                  onChange={(e) => setJobDescription(e.target.value)}
                />
              </CardContent>
            </Card>
          </div>

          {/* Resume Upload - 40% */}
          <div className="lg:col-span-2">
            <Card className="backdrop-blur-[16px] bg-white/75 border border-white/[0.18] shadow-md rounded-xl h-full">
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <FiUpload className="w-4 h-4 text-primary" />
                  Upload Resumes
                </CardTitle>
                <CardDescription>PDF or DOCX files accepted.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Dropzone */}
                <div
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                  className={cn(
                    'border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all duration-200',
                    isDragOver
                      ? 'border-primary bg-primary/5 scale-[1.01]'
                      : 'border-border hover:border-primary/50 hover:bg-secondary/50'
                  )}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept=".pdf,.docx,.doc"
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files?.length) {
                        handleFileUpload(e.target.files)
                        e.target.value = ''
                      }
                    }}
                  />
                  <FiUpload className="w-8 h-8 mx-auto mb-3 text-muted-foreground" />
                  <p className="text-sm font-medium mb-1">
                    {isDragOver ? 'Drop files here' : 'Drag & drop resumes here'}
                  </p>
                  <p className="text-xs text-muted-foreground">or click to browse</p>
                </div>

                {isUploading && (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                    Uploading files...
                  </div>
                )}

                {/* Uploaded file list */}
                {uploadedFiles.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                      {uploadedFiles.length} file{uploadedFiles.length !== 1 ? 's' : ''} uploaded
                    </p>
                    {uploadedFiles.map((file, idx) => (
                      <div key={idx} className="flex items-center justify-between bg-secondary/50 rounded-lg px-3 py-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <FiFileText className="w-4 h-4 text-primary flex-shrink-0" />
                          <span className="text-sm truncate">{file.name}</span>
                          <span className="text-xs text-muted-foreground flex-shrink-0">
                            {(file.size / 1024).toFixed(0)}KB
                          </span>
                        </div>
                        <button onClick={() => removeFile(idx)} className="text-muted-foreground hover:text-destructive transition-colors p-1">
                          <FiX className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {/* Sample files indicator */}
                {sampleDataOn && uploadedFiles.length === 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">4 sample resumes loaded</p>
                    {['Sarah_Chen_Resume.pdf', 'Marcus_Johnson_Resume.pdf', 'Priya_Patel_Resume.docx', 'Alex_Rivera_Resume.pdf'].map((name, idx) => (
                      <div key={idx} className="flex items-center gap-2 bg-secondary/50 rounded-lg px-3 py-2">
                        <FiFileText className="w-4 h-4 text-primary" />
                        <span className="text-sm">{name}</span>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Error */}
        {screeningError && (
          <div className="flex items-start gap-3 bg-red-50 border border-red-200 rounded-xl p-4">
            <FiAlertCircle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-medium text-red-800">Screening Error</p>
              <p className="text-sm text-red-600">{screeningError}</p>
            </div>
          </div>
        )}

        {/* Action Button */}
        <Button
          onClick={handleScreenAndRank}
          disabled={isScreening}
          size="lg"
          className="w-full lg:w-auto px-8 bg-primary text-primary-foreground hover:bg-primary/90 shadow-md"
        >
          {isScreening ? (
            <>
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2" />
              Analyzing Resumes...
            </>
          ) : (
            <>
              <FiSearch className="w-4 h-4 mr-2" />
              Screen & Rank
            </>
          )}
        </Button>

        {/* Screening Progress */}
        {isScreening && (
          <Card className="backdrop-blur-[16px] bg-white/75 border border-white/[0.18] shadow-md rounded-xl">
            <CardContent className="p-6">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                <p className="text-sm font-medium">AI is analyzing resumes against the job description...</p>
              </div>
              <CandidateSkeleton />
            </CardContent>
          </Card>
        )}
      </div>
    )
  }

  // ---- Render Review & Schedule Section ----
  function renderReviewSection() {
    const candidatesToShow = effectiveCandidates
    const selectedCount = candidatesToShow.filter((c) => c.selected).length
    const interviewsToShow = scheduledInterviews.length > 0 ? scheduledInterviews : (sampleDataOn ? [] : [])
    const displayMsg = schedulingMessage || (sampleDataOn ? '' : '')

    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-bold mb-1">Review & Schedule</h2>
          <p className="text-muted-foreground text-sm">Review screened candidates and schedule interviews for selected candidates.</p>
        </div>

        {/* Summary */}
        {(displaySummary || candidatesToShow.length > 0) && (
          <Card className="backdrop-blur-[16px] bg-white/75 border border-white/[0.18] shadow-md rounded-xl">
            <CardContent className="p-6">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
                  <FiClipboard className="w-5 h-5 text-primary" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-semibold text-sm mb-1">Screening Summary</h3>
                  {displaySummary ? renderMarkdown(displaySummary) : (
                    <p className="text-sm text-muted-foreground">{candidatesToShow.length} candidate{candidatesToShow.length !== 1 ? 's' : ''} screened and ranked.</p>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Candidate List */}
        {candidatesToShow.length > 0 ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-sm flex items-center gap-2">
                <FiUsers className="w-4 h-4" />
                Ranked Candidates ({candidatesToShow.length})
              </h3>
              <span className="text-xs text-muted-foreground">{selectedCount} selected for interview</span>
            </div>

            <ScrollArea className="max-h-[600px]">
              <div className="space-y-3 pr-2">
                {candidatesToShow.map((candidate, idx) => (
                  <Card key={idx} className={cn(
                    'backdrop-blur-[16px] bg-white/75 border shadow-md rounded-xl transition-all duration-200',
                    candidate.selected ? 'border-primary/40 bg-primary/[0.03]' : 'border-white/[0.18]'
                  )}>
                    <CardContent className="p-5">
                      <div className="flex items-start gap-4">
                        {/* Checkbox */}
                        <div className="pt-1">
                          <Checkbox
                            checked={candidate.selected || false}
                            onCheckedChange={() => toggleCandidateSelection(idx)}
                          />
                        </div>

                        {/* Main Content */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between flex-wrap gap-2 mb-2">
                            <div className="flex items-center gap-3">
                              <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center">
                                <FiUser className="w-4 h-4 text-primary" />
                              </div>
                              <div>
                                <h4 className="font-semibold text-sm">{candidate.name}</h4>
                                <p className="text-xs text-muted-foreground flex items-center gap-1">
                                  <FiMail className="w-3 h-3" />
                                  {candidate.email}
                                </p>
                              </div>
                            </div>
                            <ScoreBadge score={candidate.score} />
                          </div>

                          {/* Quick stats */}
                          <div className="flex items-center gap-4 mb-3 text-xs text-muted-foreground">
                            <span className="flex items-center gap-1">
                              <FiBriefcase className="w-3 h-3" />
                              {candidate.experience_years} yr{candidate.experience_years !== 1 ? 's' : ''} exp
                            </span>
                            <span className="flex items-center gap-1">
                              <FiBookOpen className="w-3 h-3" />
                              {candidate.education}
                            </span>
                          </div>

                          {/* Skills */}
                          <div className="flex flex-wrap gap-1.5 mb-2">
                            {Array.isArray(candidate.matched_skills) && candidate.matched_skills.map((skill, si) => (
                              <Badge key={si} variant="secondary" className="bg-emerald-100 text-emerald-800 border-emerald-200 text-xs px-2 py-0.5">
                                <FiCheck className="w-3 h-3 mr-1" />
                                {skill}
                              </Badge>
                            ))}
                            {Array.isArray(candidate.skill_gaps) && candidate.skill_gaps.map((gap, gi) => (
                              <Badge key={gi} variant="secondary" className="bg-orange-100 text-orange-800 border-orange-200 text-xs px-2 py-0.5">
                                <FiAlertCircle className="w-3 h-3 mr-1" />
                                {gap}
                              </Badge>
                            ))}
                          </div>

                          {/* Rationale - one line preview */}
                          <p className="text-xs text-muted-foreground line-clamp-2">{candidate.rationale}</p>

                          {/* Expandable Details */}
                          <Accordion type="single" collapsible className="mt-2">
                            <AccordionItem value="details" className="border-none">
                              <AccordionTrigger className="py-2 text-xs font-medium text-primary hover:no-underline">
                                Full Analysis
                              </AccordionTrigger>
                              <AccordionContent>
                                <div className="space-y-3 pt-2">
                                  <div>
                                    <p className="text-xs font-medium mb-1">Rationale</p>
                                    <p className="text-sm text-muted-foreground">{candidate.rationale}</p>
                                  </div>
                                  <Separator />
                                  <div className="grid grid-cols-2 gap-4 text-xs">
                                    <div>
                                      <p className="font-medium mb-1">Experience</p>
                                      <p className="text-muted-foreground">{candidate.experience_years} years</p>
                                    </div>
                                    <div>
                                      <p className="font-medium mb-1">Education</p>
                                      <p className="text-muted-foreground">{candidate.education}</p>
                                    </div>
                                    <div>
                                      <p className="font-medium mb-1">Matched Skills ({Array.isArray(candidate.matched_skills) ? candidate.matched_skills.length : 0})</p>
                                      <p className="text-muted-foreground">{Array.isArray(candidate.matched_skills) ? candidate.matched_skills.join(', ') : 'None'}</p>
                                    </div>
                                    <div>
                                      <p className="font-medium mb-1">Skill Gaps ({Array.isArray(candidate.skill_gaps) ? candidate.skill_gaps.length : 0})</p>
                                      <p className="text-muted-foreground">{Array.isArray(candidate.skill_gaps) ? candidate.skill_gaps.join(', ') : 'None'}</p>
                                    </div>
                                  </div>
                                  <Separator />
                                  <div className="flex items-center gap-2">
                                    <FiMail className="w-3 h-3 text-muted-foreground" />
                                    <span className="text-xs text-muted-foreground">{candidate.email}</span>
                                  </div>
                                </div>
                              </AccordionContent>
                            </AccordionItem>
                          </Accordion>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </ScrollArea>

            {/* Scheduling Config */}
            <Separator className="my-6" />
            <Card className="backdrop-blur-[16px] bg-white/75 border border-white/[0.18] shadow-md rounded-xl">
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <FiCalendar className="w-4 h-4 text-primary" />
                  Schedule Interviews
                </CardTitle>
                <CardDescription>
                  Configure interview settings for {selectedCount > 0 ? `${selectedCount} selected` : 'selected'} candidate{selectedCount !== 1 ? 's' : ''}.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="manager-email" className="text-sm flex items-center gap-1">
                      <FiMail className="w-3 h-3" />
                      Hiring Manager Email
                    </Label>
                    <Input
                      id="manager-email"
                      type="email"
                      placeholder="manager@company.com"
                      value={sampleDataOn && !hiringManagerEmail ? 'hiring@company.com' : hiringManagerEmail}
                      onChange={(e) => setHiringManagerEmail(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="duration" className="text-sm flex items-center gap-1">
                      <FiClock className="w-3 h-3" />
                      Interview Duration
                    </Label>
                    <Select value={interviewDuration} onValueChange={setInterviewDuration}>
                      <SelectTrigger id="duration">
                        <SelectValue placeholder="Select duration" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="15">15 minutes</SelectItem>
                        <SelectItem value="30">30 minutes</SelectItem>
                        <SelectItem value="45">45 minutes</SelectItem>
                        <SelectItem value="60">60 minutes</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* Pre-filled candidate emails */}
                {selectedCount > 0 && (
                  <div className="space-y-2">
                    <Label className="text-sm">Candidate Emails</Label>
                    <div className="space-y-1.5">
                      {candidatesToShow.filter((c) => c.selected).map((c, i) => (
                        <div key={i} className="flex items-center gap-2 bg-secondary/50 rounded-lg px-3 py-2 text-sm">
                          <FiCheckCircle className="w-4 h-4 text-primary flex-shrink-0" />
                          <span className="font-medium">{c.name}</span>
                          <span className="text-muted-foreground">{c.email}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {schedulingError && (
                  <div className="flex items-start gap-3 bg-red-50 border border-red-200 rounded-xl p-4">
                    <FiAlertCircle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="text-sm font-medium text-red-800">Scheduling Error</p>
                      <p className="text-sm text-red-600">{schedulingError}</p>
                    </div>
                  </div>
                )}

                <Button
                  onClick={handleScheduleInterviews}
                  disabled={isScheduling || selectedCount === 0}
                  size="lg"
                  className="w-full md:w-auto px-8 bg-primary text-primary-foreground hover:bg-primary/90 shadow-md"
                >
                  {isScheduling ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2" />
                      Scheduling...
                    </>
                  ) : (
                    <>
                      <FiCalendar className="w-4 h-4 mr-2" />
                      Schedule Interviews ({selectedCount})
                    </>
                  )}
                </Button>
              </CardContent>
            </Card>

            {/* Scheduling Results */}
            {isScheduling && (
              <Card className="backdrop-blur-[16px] bg-white/75 border border-white/[0.18] shadow-md rounded-xl">
                <CardContent className="p-6">
                  <div className="flex items-center gap-3 mb-4">
                    <div className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                    <p className="text-sm font-medium">Finding available time slots and booking interviews...</p>
                  </div>
                  <div className="space-y-3">
                    {[1, 2].map((i) => (
                      <div key={i} className="flex items-center gap-4 p-4 bg-secondary/30 rounded-xl">
                        <Skeleton className="h-10 w-10 rounded-full" />
                        <div className="flex-1">
                          <Skeleton className="h-4 w-32 mb-2" />
                          <Skeleton className="h-3 w-48" />
                        </div>
                        <Skeleton className="h-6 w-20 rounded-full" />
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {scheduledInterviews.length > 0 && (
              <Card className="backdrop-blur-[16px] bg-white/75 border border-white/[0.18] shadow-md rounded-xl border-emerald-200">
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2 text-emerald-800">
                    <FiCheckCircle className="w-5 h-5" />
                    Interviews Scheduled
                  </CardTitle>
                  {schedulingMessage && (
                    <CardDescription>{schedulingMessage}</CardDescription>
                  )}
                </CardHeader>
                <CardContent className="space-y-3">
                  {scheduledInterviews.map((interview, idx) => (
                    <div key={idx} className="flex items-center gap-4 bg-emerald-50/50 border border-emerald-100 rounded-xl p-4">
                      <div className="w-10 h-10 rounded-full bg-emerald-100 flex items-center justify-center flex-shrink-0">
                        <FiCalendar className="w-5 h-5 text-emerald-700" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-sm">{interview.candidate_name}</p>
                        <p className="text-xs text-muted-foreground flex items-center gap-2 flex-wrap">
                          <span className="flex items-center gap-1">
                            <FiClock className="w-3 h-3" />
                            {interview.interview_date} at {interview.interview_time}
                          </span>
                          <span>{interview.duration_minutes} min</span>
                          <span className="flex items-center gap-1">
                            <FiMail className="w-3 h-3" />
                            {interview.candidate_email}
                          </span>
                        </p>
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <StatusBadge status={interview.status} />
                        {interview.calendar_link && (
                          <a
                            href={interview.calendar_link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-primary hover:text-primary/80 transition-colors"
                          >
                            <FiExternalLink className="w-4 h-4" />
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}
          </div>
        ) : (
          <Card className="backdrop-blur-[16px] bg-white/75 border border-white/[0.18] shadow-md rounded-xl">
            <CardContent className="p-12 text-center">
              <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-secondary flex items-center justify-center">
                <FiUsers className="w-8 h-8 text-muted-foreground" />
              </div>
              <h3 className="font-semibold text-lg mb-2">No Candidates Yet</h3>
              <p className="text-sm text-muted-foreground max-w-md mx-auto mb-4">
                Head to the Screen & Rank section to upload resumes and analyze candidates against your job description.
              </p>
              <Button variant="outline" onClick={() => setActiveSection('screen')}>
                <FiSearch className="w-4 h-4 mr-2" />
                Go to Screening
              </Button>
            </CardContent>
          </Card>
        )}
      </div>
    )
  }

  // ---- Render History Section ----
  function renderHistorySection() {
    const historyToShow = displayHistory

    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-bold mb-1">Interview History</h2>
          <p className="text-muted-foreground text-sm">Track all past screenings and scheduled interviews.</p>
        </div>

        {selectedHistoryEntry ? (
          <div className="space-y-4">
            <Button variant="outline" size="sm" onClick={() => setSelectedHistoryEntry(null)}>
              <FiChevronUp className="w-4 h-4 mr-1" />
              Back to History
            </Button>
            <Card className="backdrop-blur-[16px] bg-white/75 border border-white/[0.18] shadow-md rounded-xl">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-lg">{selectedHistoryEntry.jobTitle}</CardTitle>
                  <StatusBadge status={selectedHistoryEntry.status} />
                </div>
                <CardDescription>
                  {selectedHistoryEntry.date} | {selectedHistoryEntry.candidatesScreened} candidates | {selectedHistoryEntry.interviewsScheduled} interviews
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Candidates */}
                {Array.isArray(selectedHistoryEntry.candidates) && selectedHistoryEntry.candidates.length > 0 && (
                  <div>
                    <h4 className="font-semibold text-sm mb-3 flex items-center gap-2">
                      <FiUsers className="w-4 h-4" />
                      Screened Candidates
                    </h4>
                    <div className="space-y-2">
                      {selectedHistoryEntry.candidates.map((c, idx) => (
                        <div key={idx} className="flex items-center gap-3 bg-secondary/30 rounded-xl p-3">
                          <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                            <FiUser className="w-4 h-4 text-primary" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium">{c.name}</p>
                            <p className="text-xs text-muted-foreground">{c.email}</p>
                          </div>
                          <ScoreBadge score={c.score} />
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Interviews */}
                {Array.isArray(selectedHistoryEntry.interviews) && selectedHistoryEntry.interviews.length > 0 && (
                  <div>
                    <h4 className="font-semibold text-sm mb-3 flex items-center gap-2">
                      <FiCalendar className="w-4 h-4" />
                      Scheduled Interviews
                    </h4>
                    <div className="space-y-2">
                      {selectedHistoryEntry.interviews.map((iv, idx) => (
                        <div key={idx} className="flex items-center gap-3 bg-emerald-50/50 border border-emerald-100 rounded-xl p-3">
                          <div className="w-8 h-8 rounded-full bg-emerald-100 flex items-center justify-center">
                            <FiCalendar className="w-4 h-4 text-emerald-700" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium">{iv.candidate_name}</p>
                            <p className="text-xs text-muted-foreground">
                              {iv.interview_date} at {iv.interview_time} | {iv.duration_minutes} min
                            </p>
                          </div>
                          <StatusBadge status={iv.status} />
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {(!Array.isArray(selectedHistoryEntry.candidates) || selectedHistoryEntry.candidates.length === 0) &&
                 (!Array.isArray(selectedHistoryEntry.interviews) || selectedHistoryEntry.interviews.length === 0) && (
                  <p className="text-sm text-muted-foreground text-center py-4">No detailed data available for this entry.</p>
                )}
              </CardContent>
            </Card>
          </div>
        ) : historyToShow.length > 0 ? (
          <Card className="backdrop-blur-[16px] bg-white/75 border border-white/[0.18] shadow-md rounded-xl overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="bg-secondary/30">
                  <TableHead className="font-semibold">Job Title</TableHead>
                  <TableHead className="font-semibold text-center">Candidates</TableHead>
                  <TableHead className="font-semibold text-center">Interviews</TableHead>
                  <TableHead className="font-semibold">Date</TableHead>
                  <TableHead className="font-semibold">Status</TableHead>
                  <TableHead className="font-semibold text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {historyToShow.map((entry) => (
                  <TableRow
                    key={entry.id}
                    className="cursor-pointer hover:bg-secondary/30 transition-colors"
                    onClick={() => setSelectedHistoryEntry(entry)}
                  >
                    <TableCell className="font-medium">{entry.jobTitle}</TableCell>
                    <TableCell className="text-center">
                      <Badge variant="secondary" className="text-xs">{entry.candidatesScreened}</Badge>
                    </TableCell>
                    <TableCell className="text-center">
                      <Badge variant="secondary" className="text-xs">{entry.interviewsScheduled}</Badge>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">{entry.date}</TableCell>
                    <TableCell>
                      <StatusBadge status={entry.status} />
                    </TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="sm" className="text-xs">
                        View Details
                        <FiChevronDown className="w-3 h-3 ml-1" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        ) : (
          <Card className="backdrop-blur-[16px] bg-white/75 border border-white/[0.18] shadow-md rounded-xl">
            <CardContent className="p-12 text-center">
              <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-secondary flex items-center justify-center">
                <FiClipboard className="w-8 h-8 text-muted-foreground" />
              </div>
              <h3 className="font-semibold text-lg mb-2">No History Yet</h3>
              <p className="text-sm text-muted-foreground max-w-md mx-auto mb-4">
                Once you screen candidates and schedule interviews, your activity will appear here.
              </p>
              <Button variant="outline" onClick={() => setActiveSection('screen')}>
                <FiSearch className="w-4 h-4 mr-2" />
                Start Screening
              </Button>
            </CardContent>
          </Card>
        )}
      </div>
    )
  }

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-gradient-to-br from-[hsl(160,40%,94%)] via-[hsl(180,35%,93%)] to-[hsl(140,40%,94%)]">
        <div className="flex h-screen overflow-hidden">
          {/* Sidebar */}
          <aside className="w-64 flex-shrink-0 bg-white/60 backdrop-blur-[16px] border-r border-white/[0.18] flex flex-col">
            {/* Logo / App Name */}
            <div className="p-6 border-b border-border/50">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-primary flex items-center justify-center shadow-md">
                  <FiAward className="w-5 h-5 text-primary-foreground" />
                </div>
                <div>
                  <h1 className="font-bold text-lg tracking-tight">RecruitFlow</h1>
                  <p className="text-xs text-muted-foreground">AI-Powered Hiring</p>
                </div>
              </div>
            </div>

            {/* Navigation */}
            <nav className="flex-1 p-4 space-y-1.5">
              <NavItem
                icon={<FiSearch className="w-4 h-4" />}
                label="Screen & Rank"
                active={activeSection === 'screen'}
                onClick={() => setActiveSection('screen')}
              />
              <NavItem
                icon={<FiCalendar className="w-4 h-4" />}
                label="Review & Schedule"
                active={activeSection === 'review'}
                onClick={() => setActiveSection('review')}
              />
              <NavItem
                icon={<FiClipboard className="w-4 h-4" />}
                label="Interview History"
                active={activeSection === 'history'}
                onClick={() => setActiveSection('history')}
              />
            </nav>

            {/* Agent Info */}
            <div className="p-4 border-t border-border/50">
              <AgentInfoPanel activeAgentId={activeAgentId} />
            </div>
          </aside>

          {/* Main Content */}
          <main className="flex-1 flex flex-col overflow-hidden">
            {/* Top Header */}
            <header className="h-16 flex items-center justify-between px-8 bg-white/40 backdrop-blur-[16px] border-b border-white/[0.18] flex-shrink-0">
              <div>
                <h2 className="font-semibold text-sm">
                  {activeSection === 'screen' && 'Screen & Rank'}
                  {activeSection === 'review' && 'Review & Schedule'}
                  {activeSection === 'history' && 'Interview History'}
                </h2>
              </div>
              <div className="flex items-center gap-4">
                {/* Sample Data Toggle */}
                <div className="flex items-center gap-2">
                  <Label htmlFor="sample-toggle" className="text-xs text-muted-foreground cursor-pointer">Sample Data</Label>
                  <Switch
                    id="sample-toggle"
                    checked={sampleDataOn}
                    onCheckedChange={setSampleDataOn}
                  />
                </div>
                {/* User Avatar */}
                <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                  <FiUser className="w-4 h-4 text-primary" />
                </div>
              </div>
            </header>

            {/* Page Content */}
            <ScrollArea className="flex-1">
              <div className="p-8 max-w-5xl mx-auto">
                {activeSection === 'screen' && renderScreeningSection()}
                {activeSection === 'review' && renderReviewSection()}
                {activeSection === 'history' && renderHistorySection()}
              </div>
            </ScrollArea>
          </main>
        </div>
      </div>
    </ErrorBoundary>
  )
}
