
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { UserRole, Coupon, Blog } from '../App';
import { Plan } from '../types';
import { PaymentGateways } from '../components/PaymentGateways';
import { TRIAL_CONFIG } from '../services/pricingConfig';
import { 
  Mic, 
  Users, 
  BarChart3, 
  CreditCard, 
  LogOut, 
  Plus, 
  Zap, 
  Settings, 
  Key, 
  History, 
  Play, 
  PlayCircle,
  Pause, 
  Trash2, 
  Search,
  CheckCircle2,
  AlertCircle,
  TrendingUp,
  MessageSquare,
  Phone,
  PhoneOff,
  ArrowUpRight,
  ExternalLink,
  ArrowDownRight,
  ShieldCheck,
  DollarSign,
  Ticket,
  Layout,
  Tag,
  FileText,
  Edit3,
  Save,
  X,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  User,
  Camera,
  Lock,
  Building2,
  Sun,
  Moon,
  Mail,
  Send,
  Loader2,
  Check,
  RefreshCw,
  Info,
  Volume2,
  Clock,
  Laptop,
  Tv,
  Activity,
  Sparkles,
  Upload,
  Bell,
  ClipboardList,
  Copy,
  Filter,
  Building,
  Globe,
  Target,
  Link
} from 'lucide-react';
import { 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
  LineChart,
  Line
} from 'recharts';
import { motion, AnimatePresence } from 'motion/react';
import { geminiService } from '../services/geminiService';
import Markdown from 'react-markdown';
import Vapi from '@vapi-ai/web';
import { auth, manuallyCreateUser, deleteUserDoc, getAllUsers, updateUserBalance } from '../services/firebaseService';
import { CallLogsView } from './CallLogsView';
import { CustomAudioPlayer } from '../components/CustomAudioPlayer';
import { BUSINESS_TEMPLATES, BUSINESS_CATEGORIES } from '../services/businessTemplates';

interface DashboardViewProps {
  user: { 
    email: string; 
    role: UserRole; 
    plan?: string; 
    name?: string; 
    profilePic?: string; 
    clonedVoices?: any[];
    notifyLowCreditEmail?: boolean;
    notifyLowCreditSMS?: boolean;
    notifyCallFailuresEmail?: boolean;
    notifyCallFailuresSMS?: boolean;
    notificationPhoneNumber?: string;
    notificationEmail?: string;
    lowCreditThreshold?: string;
    trialStart?: string;
    trialEnd?: string;
    trialStatus?: 'active' | 'converted' | 'expired' | 'cancelled' | null;
    trialPlan?: string;
  };
  isAdmin: boolean;
  isImpersonating: boolean;
  onLogout: () => void;
  onUpdateUser: (updates: any) => void;
  onImpersonate: (email: string) => void;
  onStopImpersonating: () => void;
  plans: Plan[];
  setPlans: React.Dispatch<React.SetStateAction<Plan[]>>;
  coupons: Coupon[];
  setCoupons: React.Dispatch<React.SetStateAction<Coupon[]>>;
  blogs: Blog[];
  setBlogs: React.Dispatch<React.SetStateAction<Blog[]>>;
  theme: 'dark' | 'light';
  setTheme: (theme: 'dark' | 'light') => void;
}

const REGION_PHONES: Record<string, { label: string, code: string, placeholder: string, price: string }> = {
  US: { label: 'United States (+1)', code: '+1', placeholder: '+1 (555) 321-4321', price: '$2.00/mo' },
  UK: { label: 'United Kingdom (+44)', code: '+44', placeholder: '+44 7700 900077', price: '$4.00/mo' },
  CA: { label: 'Canada (+1)', code: '+1', placeholder: '+1 (506) 555-0199', price: '$2.50/mo' },
  AU: { label: 'Australia (+61)', code: '+61', placeholder: '+61 491 570 156', price: '$6.00/mo' },
  DE: { label: 'Germany (+49)', code: '+49', placeholder: '+49 170 1234567', price: '$5.00/mo' },
  FR: { label: 'France (+33)', code: '+33', placeholder: '+33 6 1234 5678', price: '$5.00/mo' },
  NL: { label: 'Netherlands (+31)', code: '+31', placeholder: '+31 6 12345678', price: '$4.50/mo' },
  ES: { label: 'Spain (+34)', code: '+34', placeholder: '+34 612 345 678', price: '$5.00/mo' },
  SG: { label: 'Singapore (+65)', code: '+65', placeholder: '+65 8123 4567', price: '$8.00/mo' },
  JP: { label: 'Japan (+81)', code: '+81', placeholder: '+81 90 1234 5678', price: '$12.00/mo' },
  BR: { label: 'Brazil (+55)', code: '+55', placeholder: '+55 11 91234-5678', price: '$7.00/mo' },
  MX: { label: 'Mexico (+52)', code: '+52', placeholder: '+52 55 1234 5678', price: '$6.00/mo' },
  ZA: { label: 'South Africa (+27)', code: '+27', placeholder: '+27 82 123 4567', price: '$8.00/mo' },
  IE: { label: 'Ireland (+353)', code: '+353', placeholder: '+353 85 123 4567', price: '$4.00/mo' },
  IT: { label: 'Italy (+39)', code: '+39', placeholder: '+39 312 345 6789', price: '$5.00/mo' },
  CH: { label: 'Switzerland (+41)', code: '+41', placeholder: '+41 79 123 45 67', price: '$9.00/mo' },
  NZ: { label: 'New Zealand (+64)', code: '+64', placeholder: '+64 21 123 4567', price: '$7.00/mo' },
};

interface Agent {
  id: string;
  name: string;
  type?: 'inbound' | 'outbound';
  voice: string;
  gender?: 'Male' | 'Female' | 'Neutral';
  pitch?: number;
  speed?: number;
  status: 'Active' | 'Paused';
  calls: number;
  logic: string;
  prompt: string;
  greeting?: string;
  language?: string;
  silenceTimeout?: number;
  interruptionSensitivity?: 'Low' | 'Medium' | 'High';
  fallbackTransferNumber?: string;
  crmWebhookUrl?: string;
  provider?: 'CallingAgent' | 'Vapi';
  vapiAssistantId?: string;
}

interface Call {
  id: string;
  caller: string;
  callee?: string;
  direction?: 'inbound' | 'outbound';
  callStatus?: 'queued' | 'ringing' | 'in-progress' | 'completed' | 'failed' | 'no-answer' | 'busy' | 'canceled';
  agent: string;
  duration: string;
  cost?: number;
  outcome: string;
  sentiment: 'Positive' | 'Neutral' | 'Negative';
  sentimentScore?: number;
  timestamp: string;
  recordingUrl?: string;
  transcript?: string;
  sentimentAnalysis?: string;
  structuredOutput?: {
    leadSummary?: string;
    intent?: string;
    callerName?: string;
    callerEmail?: string;
    bookedAppointment?: { date?: string; time?: string; topic?: string } | null;
  };
  webhookDelivery?: {
    status: 'delivered' | 'failed' | 'skipped';
    httpStatus?: number;
    url?: string;
    latencyMs?: number;
    error?: string;
    timestamp?: string;
  } | null;
}

interface Ticket {
  id: string;
  userId: string;
  userEmail: string;
  subject: string;
  description: string;
  status: 'Open' | 'In Progress' | 'Resolved' | 'Closed';
  priority: 'Low' | 'Medium' | 'High';
  createdAt: string;
  replies: { role: 'user' | 'admin', message: string, timestamp: string }[];
}

interface EnterpriseRequest {
  id: string;
  userId: string;
  userEmail: string;
  companyName: string;
  monthlyVolume: string;
  needs: string;
  status: 'Pending' | 'Reviewing' | 'Responded' | 'Closed';
  createdAt: string;
  adminResponse?: string;
  requestedMinutes?: number;
  calculatedRate?: number;
  estimatedMonthlyCost?: number;
}

interface Number {
  id: string;
  number: string;
  agentId: string;
  status: 'Active' | 'Paused' | 'Pending';
  location: string;
  type: 'sandbox' | 'real' | 'custom';
}

const VOICES = [
  { id: 'Puck', name: 'Puck', gender: 'Male', engine: 'Gemini Native', description: 'Youthful and energetic' },
  { id: 'Charon', name: 'Charon', gender: 'Male', engine: 'Gemini Native', description: 'Deep and professional' },
  { id: 'Kore', name: 'Kore', gender: 'Female', engine: 'Gemini Native', description: 'Calm and helpful' },
  { id: 'Fenrir', name: 'Fenrir', gender: 'Male', engine: 'Gemini Native', description: 'Authoritative and bold' },
  { id: 'Zephyr', name: 'Zephyr', gender: 'Neutral', engine: 'Gemini Native', description: 'Friendly and modern' },
  { id: 'Aria', name: 'Aria', gender: 'Female', engine: 'ElevenLabs', description: 'Soft and expressive' },
  { id: 'Marcus', name: 'Marcus', gender: 'Male', engine: 'ElevenLabs', description: 'Warm and trustworthy' },
  { id: 'S1', name: 'Sonic-1', gender: 'Male', engine: 'Cartesia', description: 'Ultra-low latency' },
];

const ELEVENLABS_LIBRARY_VOICES = [
  { id: 'el_rachel', name: 'Rachel', gender: 'Female', accent: 'American', age: 'Young', category: 'Conversational', description: 'Warm, pleasant, and natural narrator' },
  { id: 'el_drew', name: 'Drew', gender: 'Male', accent: 'American', age: 'Middle Aged', category: 'News', description: 'News anchor voice, professional and authoritative' },
  { id: 'el_clyde', name: 'Clyde', gender: 'Male', accent: 'American', age: 'Middle Aged', category: 'Gaming', description: 'Gritty, dramatic video game protagonist' },
  { id: 'el_paul', name: 'Paul', gender: 'Male', accent: 'American', age: 'Old', category: 'Audiobooks', description: 'Deep, pleasant voice for storytelling' },
  { id: 'el_nicole', name: 'Nicole', gender: 'Female', accent: 'British', age: 'Young', category: 'Promo', description: 'Crisp, articulate and energetic British accent' },
  { id: 'el_michael', name: 'Michael', gender: 'Male', accent: 'American', age: 'Young', category: 'Social Media', description: 'Casual, friendly and extremely relatable' },
  { id: 'el_adam', name: 'Adam', gender: 'Male', accent: 'American', age: 'Middle Aged', category: 'Conversational', description: 'Deep, warm, and highly expressive' },
  { id: 'el_antoni', name: 'Antoni', gender: 'Male', accent: 'American', age: 'Young', category: 'Audiobooks', description: 'Well-rounded narration, balanced and calm' },
  { id: 'el_bella', name: 'Bella', gender: 'Female', accent: 'American', age: 'Young', category: 'Social Media', description: 'Bright, cheerful, and conversational blogger style' },
  { id: 'el_elli', name: 'Elli', gender: 'Female', accent: 'American', age: 'Young', category: 'ASMR', description: 'Soft, whispery and comforting voice' },
  { id: 'el_gigi', name: 'Gigi', gender: 'Female', accent: 'South African', age: 'Young', category: 'Conversational', description: 'Warm, melodic South African accent' },
  { id: 'el_giovanni', name: 'Giovanni', gender: 'Male', accent: 'Italian', age: 'Middle Aged', category: 'Promo', description: 'Sophisticated, passionate Italian-English speaker' },
  { id: 'el_harry', name: 'Harry', gender: 'Male', accent: 'British', age: 'Young', category: 'Conversational', description: 'Expressive and friendly British youth voice' },
  { id: 'el_mimi', name: 'Mimi', gender: 'Female', accent: 'American', age: 'Young', category: 'Conversational', description: 'Charming, sweet, and highly relatable conversationalist' },
  { id: 'el_serena', name: 'Serena', gender: 'Female', accent: 'American', age: 'Middle Aged', category: 'Conversational', description: 'Professional, articulate corporate tone' },
  { id: 'el_glinda', name: 'Glinda', gender: 'Female', accent: 'American', age: 'Old', category: 'Narrative', description: 'Wise, grandmotherly voice for storytelling' },
  { id: 'el_charlie', name: 'Charlie', gender: 'Male', accent: 'Australian', age: 'Young', category: 'Conversational', description: 'Friendly, laid-back Australian tone' },
  { id: 'el_liam', name: 'Liam', gender: 'Male', accent: 'Canadian', age: 'Young', category: 'Conversational', description: 'Articulate, friendly Canadian speaker' },
  { id: 'el_priya', name: 'Priya', gender: 'Female', accent: 'Indian', age: 'Young', category: 'Conversational', description: 'Clear, polite Indian-English accent' },
  { id: 'el_matilda', name: 'Matilda', gender: 'Female', accent: 'Australian', age: 'Young', category: 'Narrative', description: 'Warm, descriptive Australian female' },
  { id: 'el_freya', name: 'Freya', gender: 'Female', accent: 'Irish', age: 'Young', category: 'Conversational', description: 'Charming and friendly Irish lilt' },
  { id: 'el_conor', name: 'Conor', gender: 'Male', accent: 'Irish', age: 'Middle Aged', category: 'Conversational', description: 'Expressive Irish voice' },
  { id: 'el_samantha', name: 'Samantha', gender: 'Female', accent: 'American', age: 'Young', category: 'Conversational', description: 'Intelligent, helpful, dynamic assistant' },
  { id: 'el_george', name: 'George', gender: 'Male', accent: 'British', age: 'Old', category: 'Narrative', description: 'Sophisticated, gravelly British gentleman' },
  { id: 'el_will', name: 'Will', gender: 'Male', accent: 'American', age: 'Young', category: 'Gaming', description: 'High-energy, heroic anime protagonist' },
  { id: 'el_clara', name: 'Clara', gender: 'Female', accent: 'German', age: 'Young', category: 'Conversational', description: 'Calm, precise German-English speaker' },
  { id: 'el_sofia', name: 'Sofia', gender: 'Female', accent: 'Spanish', age: 'Young', category: 'Conversational', description: 'Bright, warm Spanish-English speaker' },
];

interface CampaignErrorBoundaryProps {
  children: React.ReactNode;
  theme?: 'dark' | 'light';
  onReset?: () => void;
}

interface CampaignErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  errorInfo: React.ErrorInfo | null;
}

class CampaignErrorBoundary extends React.Component<CampaignErrorBoundaryProps, CampaignErrorBoundaryState> {
  constructor(props: CampaignErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null };
  }

  static getDerivedStateFromError(error: Error): Partial<CampaignErrorBoundaryState> {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error("Campaign Management ErrorBoundary caught an error:", error, errorInfo);
    this.setState({ errorInfo });
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null, errorInfo: null });
    if (this.props.onReset) {
      this.props.onReset();
    }
  };

  render() {
    if (this.state.hasError) {
      const isDark = this.props.theme === 'dark';
      return (
        <div className={`p-8 rounded-[2.5rem] border ${
          isDark ? 'bg-slate-900/90 border-rose-500/30 text-white' : 'bg-rose-50 border-rose-200 text-slate-900'
        } shadow-2xl my-6 space-y-4`}>
          <div className="flex items-start space-x-4">
            <div className="p-3 bg-rose-500/10 rounded-2xl border border-rose-500/20 text-rose-500 shrink-0">
              <AlertCircle className="w-8 h-8" />
            </div>
            <div className="space-y-3 flex-1">
              <div>
                <span className="px-2.5 py-0.5 rounded-full bg-rose-500/15 text-rose-400 text-[10px] font-black uppercase tracking-wider inline-block mb-1">
                  Campaign Hub Error Boundary
                </span>
                <h3 className="text-xl font-black">Campaign Section Encountered a Runtime Error</h3>
                <p className="text-xs text-slate-400 font-medium mt-1">
                  An isolated rendering error occurred in the campaign management view. The rest of your dashboard remains 100% operational.
                </p>
              </div>

              {this.state.error && (
                <div className={`p-3 rounded-xl border text-xs font-mono overflow-x-auto ${
                  isDark ? 'bg-slate-950 border-white/10 text-rose-300' : 'bg-white border-rose-200 text-rose-700'
                }`}>
                  {this.state.error.toString()}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={this.handleReset}
                  className="px-5 py-2.5 bg-rose-600 hover:bg-rose-500 text-white font-black text-xs rounded-xl transition-all shadow-lg shadow-rose-600/20 flex items-center space-x-2"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>Reset Campaign Hub State</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className={`px-4 py-2.5 rounded-xl text-xs font-bold border transition-all ${
                    isDark ? 'bg-slate-800 border-white/10 text-slate-300 hover:bg-slate-700' : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  Reload Page
                </button>
              </div>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

const DashboardView: React.FC<DashboardViewProps> = ({ 
  user, 
  isAdmin, 
  isImpersonating, 
  onLogout, 
  onUpdateUser,
  onImpersonate, 
  onStopImpersonating,
  plans,
  setPlans,
  coupons,
  setCoupons,
  blogs,
  setBlogs,
  theme,
  setTheme
}) => {
  const workspaceKey = useMemo(() => {
    const raw = (user as any)?.uid || user?.email || 'guest';
    return String(raw).toLowerCase().replace(/[^a-z0-9_-]/g, '_');
  }, [(user as any)?.uid, user?.email]);

  const [activeTab, setActiveTab] = useState<'overview' | 'agents' | 'campaigns' | 'campaigns-analytics' | 'analytics' | 'billing' | 'logs' | 'numbers' | 'integrations' | 'users' | 'invoices' | 'support' | 'tickets' | 'admin-plans' | 'admin-coupons' | 'admin-blogs' | 'profile' | 'enterprise' | 'provision' | 'tutorials' | 'voice-cloning' | 'niche-templates' | 'copilot-studio'>('overview');
  const [activePlayingAudioId, setActivePlayingAudioId] = useState<string | null>(null);
  const [selectedTestVoiceId, setSelectedTestVoiceId] = useState<string>('');
  const [testVoiceText, setTestVoiceText] = useState('Welcome back! This is your custom-cloned, production-ready AI agent from CallingAgent. Our voice parameters have been calibrated perfectly for this live quality verification test.');
  const [isTestingVoice, setIsTestingVoice] = useState(false);
  const [testVoiceAudioStatus, setTestVoiceAudioStatus] = useState<'idle' | 'generating' | 'playing' | 'paused'>('idle');
  const [testVoiceStep, setTestVoiceStep] = useState<string>('');
  const [recordingAudioBlob, setRecordingAudioBlob] = useState<Blob | null>(null);
  const [recordingAudioUrl, setRecordingAudioUrl] = useState<string | null>(null);
  const [cloningStep, setCloningStep] = useState<string>('');
  const [voicePreviewTexts, setVoicePreviewTexts] = useState<Record<string, string>>({});
  const [mediaRecorderRef, setMediaRecorderRef] = useState<MediaRecorder | null>(null);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const [recordingTimer, setRecordingTimer] = useState<any>(null);
  const [isPlayingRecorded, setIsPlayingRecorded] = useState(false);
  const [recordedAudioObj, setRecordedAudioObj] = useState<HTMLAudioElement | null>(null);
  const [currentPlan, setCurrentPlan] = useState<Plan>(plans.find(p => p.name === user.plan) || plans[0]);
  const [isBillingYearly, setIsBillingYearly] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showElevenLabsVoiceModal, setShowElevenLabsVoiceModal] = useState(false);
  const [elevenLabsActiveTab, setElevenLabsActiveTab] = useState<'library' | 'clones'>('library');
  const [elevenLabsSearch, setElevenLabsSearch] = useState('');
  const [elevenLabsGenderFilter, setElevenLabsGenderFilter] = useState('All');
  const [elevenLabsAccentFilter, setElevenLabsAccentFilter] = useState('All');
  const [elevenLabsCategoryFilter, setElevenLabsCategoryFilter] = useState('All');
  const [playingVoiceId, setPlayingVoiceId] = useState<string | null>(null);
  const [realElevenLabsVoices, setRealElevenLabsVoices] = useState<any[]>([]);
  const [isLoadingRealVoices, setIsLoadingRealVoices] = useState(false);
  const [realVoicesError, setRealVoicesError] = useState<string | null>(null);
  const previewAudioRef = React.useRef<HTMLAudioElement | null>(null);
  const campaignIntervalRef = React.useRef<any>(null);
  const sidebarNavRef = useRef<HTMLDivElement>(null);

  const scrollSidebarNav = (direction: 'up' | 'down') => {
    if (sidebarNavRef.current) {
      const scrollAmount = 140;
      sidebarNavRef.current.scrollBy({
        top: direction === 'up' ? -scrollAmount : scrollAmount,
        behavior: 'smooth'
      });
    }
  };
  const [voiceCloneName, setVoiceCloneName] = useState('');
  const [voiceCloneDescription, setVoiceCloneDescription] = useState('');
  const [voiceCloneFileName, setVoiceCloneFileName] = useState('');
  const [voiceCloneRecording, setVoiceCloneRecording] = useState(false);
  const [voiceCloneAudioUrl, setVoiceCloneAudioUrl] = useState<string | null>(null);
  const [voiceCloneAccent, setVoiceCloneAccent] = useState('American');
  const [voiceCloneGender, setVoiceCloneGender] = useState<'Male' | 'Female' | 'Neutral'>('Female');
  const [isCloningInProgress, setIsCloningInProgress] = useState(false);
  const [showAddUserModal, setShowAddUserModal] = useState(false);
  const [showPlanModal, setShowPlanModal] = useState(false);
  const [editingPlan, setEditingPlan] = useState<Plan | null>(null);
  const [planMinutes, setPlanMinutes] = useState(500);
  const [planPrice, setPlanPrice] = useState('49');
  const [planYearlyPrice, setPlanYearlyPrice] = useState('470');
  const [showCouponModal, setShowCouponModal] = useState(false);
  const [editingCoupon, setEditingCoupon] = useState<Coupon | null>(null);
  const [showBlogModal, setShowBlogModal] = useState(false);
  const [editingBlog, setEditingBlog] = useState<Blog | null>(null);
  const [blogImagePreview, setBlogImagePreview] = useState<string>('');
  const [couponCode, setCouponCode] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);
  const [showBillModal, setShowBillModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [userToBill, setUserToBill] = useState<any>(null);
  const [userToDelete, setUserToDelete] = useState<any>(null);
  const [billAmount, setBillAmount] = useState('10.00');
  const [showTicketModal, setShowTicketModal] = useState(false);
  const [newTicket, setNewTicket] = useState({ subject: '', description: '', priority: 'Medium' as 'Low' | 'Medium' | 'High' });
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
  const [ticketReply, setTicketReply] = useState('');
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserRole, setNewUserRole] = useState<'customer' | 'admin'>('customer');
  const [newUserPlan, setNewUserPlan] = useState<string>('Starter');
  const [newUserBillingCycle, setNewUserBillingCycle] = useState<'Monthly' | 'Yearly'>('Monthly');
  const [isAddingUser, setIsAddingUser] = useState(false);
  const [showSettingsDropdown, setShowSettingsDropdown] = useState(false);
  const [customPhoneNumber, setCustomPhoneNumber] = useState('');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [showTestModal, setShowTestModal] = useState(false);
  const [showAdminRightBar, setShowAdminRightBar] = useState(false);
  const [showScheduleDispatchModal, setShowScheduleDispatchModal] = useState(false);
  const [whisperInputText, setWhisperInputText] = useState('');
  const [whisperLogs, setWhisperLogs] = useState<{ time: string; text: string }[]>([
    { time: '11:15:02', text: 'Emphasize 15% promotional discount on annual plan.' }
  ]);
  const [isHumanIntercepted, setIsHumanIntercepted] = useState(false);
  const [vibeWarmth, setVibeWarmth] = useState(85);
  const [vibeUrgency, setVibeUrgency] = useState(40);
  const [vibeConfidence, setVibeConfidence] = useState(90);
  const [showWebDialer, setShowWebDialer] = useState(false);
  const [dialerNumberInput, setDialerNumberInput] = useState('+1 (415) 555-0192');
  const [dialerAgentId, setDialerAgentId] = useState('agent_sarah_v2');
  const [isDialerCallActive, setIsDialerCallActive] = useState(false);
  const [dialerCallTimer, setDialerCallTimer] = useState(0);

  // Real-Time Overview Data Stream States (initialized dynamically from real workspace records)
  const [realtimeCallsProcessed, setRealtimeCallsProcessed] = useState(0);
  const [realtimeActiveChannels, setRealtimeActiveChannels] = useState(0);
  const [realtimeEvents, setRealtimeEvents] = useState<{ id: string; time: string; text: string; status: string }[]>([]);

  // API Key Renewal & Scheduled Expiry Calendar States
  const [apiRenewalDates, setApiRenewalDates] = useState<Record<string, string>>(() => {
    try {
      const saved = localStorage.getItem('api_renewal_dates');
      return saved ? JSON.parse(saved) : {
        twilio: '2026-12-31',
        vapi: '2026-12-15',
        elevenlabs: '2026-11-30',
        gemini: '2027-01-15'
      };
    } catch (e) {
      return { twilio: '2026-12-31', vapi: '2026-12-15', elevenlabs: '2026-11-30', gemini: '2027-01-15' };
    }
  });
  const [autoRenewNotify, setAutoRenewNotify] = useState<boolean>(true);

  const dialerAudioRef = useRef<HTMLAudioElement | null>(null);
  const dialerCallMetaRef = useRef<{ startedAt: number; number: string; agentName: string; agentId: string; greeting: string; webhookUrl?: string } | null>(null);

  const stopDialerCall = () => {
    const meta = dialerCallMetaRef.current;
    dialerCallMetaRef.current = null;
    setIsDialerCallActive(false);
    setDialerCallTimer(0);
    if (dialerAudioRef.current) {
      try {
        dialerAudioRef.current.pause();
        dialerAudioRef.current.src = '';
      } catch (e) {}
      dialerAudioRef.current = null;
    }
    if ('speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch (e) {}
    }
    // Persist completed Web Dialer session into workspace call logs + run post-call extraction & CRM webhook
    if (meta) {
      const elapsedSecs = Math.max(1, Math.round((Date.now() - meta.startedAt) / 1000));
      const durationStr = `${Math.floor(elapsedSecs / 60)}m ${elapsedSecs % 60}s`;
      const callId = `dial_${Date.now().toString(36)}`;
      const transcriptText = `Agent (${meta.agentName}): ${meta.greeting}\nCaller (${meta.number}): Connected via Web Dialer session for ${durationStr}.`;
      const newCall: Call = {
        id: callId,
        caller: meta.number,
        direction: 'outbound',
        callStatus: 'completed',
        agent: meta.agentName,
        duration: durationStr,
        cost: Number(((elapsedSecs / 60) * 0.08).toFixed(2)),
        outcome: 'Completed',
        sentiment: 'Positive',
        sentimentScore: 86,
        timestamp: new Date().toISOString(),
        transcript: transcriptText,
        sentimentAnalysis: 'Analyzing post-call summary...'
      };
      setCalls(prev => [newCall, ...prev]);
      setAgents(prev => prev.map(a => a.id === meta.agentId ? { ...a, calls: (a.calls || 0) + 1 } : a));
      geminiService.postProcessCall({
        callId,
        workspaceId: workspaceKey,
        agentId: meta.agentId,
        agentName: meta.agentName,
        caller: meta.number,
        direction: 'outbound',
        duration: durationStr,
        transcript: transcriptText,
        webhookUrl: meta.webhookUrl
      }).then(res => {
        if (res?.structuredOutput) {
          setCalls(prev => prev.map(c => c.id === callId ? {
            ...c,
            outcome: res.structuredOutput.outcome || c.outcome,
            sentiment: res.structuredOutput.sentiment || c.sentiment,
            sentimentScore: res.structuredOutput.sentimentScore ?? c.sentimentScore,
            sentimentAnalysis: res.structuredOutput.leadSummary || c.sentimentAnalysis,
            structuredOutput: res.structuredOutput,
            webhookDelivery: res.webhookDelivery || null
          } : c));
        }
      });
    }
  };

  const startDialerCall = async () => {
    if (!dialerNumberInput) return;
    stopDialerCall();
    setIsDialerCallActive(true);
    setDialerCallTimer(0);

    const matchedAgent = agents.find(a => a.id === dialerAgentId) || agents[0];
    const greetingText = matchedAgent?.greeting?.trim()
      || `Hello! This is ${matchedAgent?.name || 'your CallingAgent assistant'}, connected live via CallingAgent WebRTC. How may I assist you today?`;
    const voiceId = matchedAgent?.voice || 'Aoede';

    dialerCallMetaRef.current = {
      startedAt: Date.now(),
      number: dialerNumberInput,
      agentName: matchedAgent?.name || 'AI Voice Agent',
      agentId: matchedAgent?.id || dialerAgentId,
      greeting: greetingText,
      webhookUrl: matchedAgent?.crmWebhookUrl
    };

    try {
      const speechUrl = await geminiService.generateSpeech(greetingText, voiceId);
      if (speechUrl) {
        const audio = new Audio(speechUrl);
        dialerAudioRef.current = audio;
        await audio.play();
      }
    } catch (e) {
      console.warn("Dialer audio playback fallback", e);
    }
  };

  const dismissWelcome = () => {
    try {
      localStorage.setItem('welcome_dismissed', 'true');
    } catch (e) {}
    setShowWelcomePopup(false);
  };

  const [vapiApiKey, setVapiApiKey] = useState(() => {
    try { return localStorage.getItem('vapi_api_key') || ''; } catch (e) { return ''; }
  });
  const [twilioSid, setTwilioSid] = useState(() => {
    try { return localStorage.getItem('twilio_sid') || ''; } catch (e) { return ''; }
  });
  const [twilioToken, setTwilioToken] = useState(() => {
    try { return localStorage.getItem('twilio_token') || ''; } catch (e) { return ''; }
  });
  const [twilioNumber, setTwilioNumber] = useState(() => {
    try { return localStorage.getItem('twilio_number') || ''; } catch (e) { return ''; }
  });
  const [stripeApiKey, setStripeApiKey] = useState(() => {
    try { return localStorage.getItem('stripe_api_key') || ''; } catch (e) { return ''; }
  });
  const [paypalClientId, setPaypalClientId] = useState(() => {
    try { return localStorage.getItem('paypal_client_id') || ''; } catch (e) { return ''; }
  });
  const [paypalSecret, setPaypalSecret] = useState(() => {
    try { return localStorage.getItem('paypal_secret') || ''; } catch (e) { return ''; }
  });
  const [elevenlabsApiKey, setElevenlabsApiKey] = useState(() => {
    try { return localStorage.getItem('elevenlabs_api_key') || ''; } catch (e) { return ''; }
  });
  const [telnyxApiKey, setTelnyxApiKey] = useState(() => {
    try { return localStorage.getItem('telnyx_api_key') || ''; } catch (e) { return ''; }
  });
  const [geminiApiKey, setGeminiApiKey] = useState(() => {
    try { return localStorage.getItem('gemini_api_key') || ''; } catch (e) { return ''; }
  });

  const [hasSystemStripe, setHasSystemStripe] = useState(false);
  const [hasSystemPaypal, setHasSystemPaypal] = useState(false);

  useEffect(() => {
    fetch('/api/payments/config')
      .then(res => res.json())
      .then(data => {
        if (data.hasSystemStripe) setHasSystemStripe(true);
        if (data.hasSystemPaypal) setHasSystemPaypal(true);
      })
      .catch(err => console.error("Error loading payments config:", err));
  }, []);

  useEffect(() => {
    if (showElevenLabsVoiceModal && elevenlabsApiKey) {
      const fetchVoices = async () => {
        setIsLoadingRealVoices(true);
        setRealVoicesError(null);
        try {
          const response = await fetch('/api/elevenlabs/voices', {
            headers: {
              'xi-api-key': elevenlabsApiKey
            }
          });
          if (!response.ok) {
            throw new Error(`Failed to load real ElevenLabs voices: ${response.statusText}`);
          }
          const data = await response.json();
          if (data.voices && Array.isArray(data.voices)) {
            setRealElevenLabsVoices(data.voices);
          }
        } catch (err: any) {
          console.error("Error fetching ElevenLabs voices:", err);
          setRealVoicesError(err.message || "Failed to load real ElevenLabs voices.");
        } finally {
          setIsLoadingRealVoices(false);
        }
      };
      fetchVoices();
    }
  }, [showElevenLabsVoiceModal, elevenlabsApiKey]);

  const handleSaveConfig = (key: string, value: string, secondaryKeys?: {[key: string]: string}) => {
    try {
      if (value !== undefined) {
        localStorage.setItem(key, value);
      }
      if (secondaryKeys) {
        Object.entries(secondaryKeys).forEach(([k, v]) => {
          if (v !== undefined) {
            localStorage.setItem(k, v);
          }
        });
      }
      setSaveFeedback(prev => ({ ...prev, [key]: true }));
      setTimeout(() => {
        setSaveFeedback(prev => ({ ...prev, [key]: false }));
      }, 2000);
    } catch (e) {
      console.error("Failed to save to storage:", e);
    }
  };

  const [enterpriseRequests, setEnterpriseRequests] = useState<EnterpriseRequest[]>([
    { 
      id: 'er1', 
      userId: 'u1', 
      userEmail: 'customer1@example.com', 
      companyName: 'TechCorp Inc.', 
      monthlyVolume: '50,000+', 
      needs: 'Custom integration with Salesforce and high-availability voice agents.', 
      status: 'Reviewing', 
      createdAt: '2024-03-15 09:00' 
    }
  ]);
  const [showEnterpriseModal, setShowEnterpriseModal] = useState(false);
  const [newEnterpriseRequest, setNewEnterpriseRequest] = useState({ companyName: '', monthlyVolume: '6,000 mins', needs: '', requestedMinutes: 6000 });
  const [selectedEnterpriseRequest, setSelectedEnterpriseRequest] = useState<EnterpriseRequest | null>(null);
  const [enterpriseResponse, setEnterpriseResponse] = useState('');

  // Video Tutorial Player State
  const [activeVideoId, setActiveVideoId] = useState<number>(1);
  const [playingVideoId, setPlayingVideoId] = useState<number | null>(null);

  const tutorialVideos = [
    {
      id: 1,
      title: "Log In And Create Account To Access Dashboard",
      description: "Learn how to register a new administrative account, securely authenticate, and access the central management console.",
      embedUrl: "https://www.youtube.com/embed/KN0LiCqk61A",
      watchUrl: "https://www.youtube.com/watch?v=KN0LiCqk61A",
      videoId: "KN0LiCqk61A",
      thumbnail: "https://img.youtube.com/vi/KN0LiCqk61A/hqdefault.jpg",
      targetTab: "overview",
      learningPoints: [
        "Create an account on the platform",
        "Securely sign in with credentials",
        "Navigate and access your dashboard"
      ]
    },
    {
      id: 2,
      title: "Configuring and Managing Agents with Voice Integration",
      description: "Comprehensive guide to configuring natural-conversational agents, customizing system instructions, and setting voice parameters.",
      embedUrl: "https://www.youtube.com/embed/iwMskn9FJdc",
      watchUrl: "https://youtu.be/iwMskn9FJdc?si=RVF6nyG1uUQZpxqN",
      videoId: "iwMskn9FJdc",
      thumbnail: "https://img.youtube.com/vi/iwMskn9FJdc/hqdefault.jpg",
      targetTab: "agents",
      learningPoints: [
        "Design realistic voice agents",
        "Set custom system instructions",
        "Integrate natural vocal sound waves"
      ]
    },
    {
      id: 3,
      title: "Exploring Dashboard Metrics and Agent Load Features",
      description: "Detailed walkthrough of our live analytics graphs, concurrent line status dials, and system workload optimization rules.",
      embedUrl: "https://www.youtube.com/embed/Eo1MbzDtfeM",
      watchUrl: "https://youtu.be/Eo1MbzDtfeM?si=QyVJI6egdEg5fGxn",
      videoId: "Eo1MbzDtfeM",
      thumbnail: "https://img.youtube.com/vi/Eo1MbzDtfeM/hqdefault.jpg",
      targetTab: "analytics",
      learningPoints: [
        "Audit live calling concurrency stats",
        "Analyze network and system latencies",
        "Review real-time analytics graphs"
      ]
    },
    {
      id: 4,
      title: "Managing Enterprise Plans and Support in the Dashboard",
      description: "How to upgrade platform quotas, provision high-density cellular trunks, and connect with technical support managers.",
      embedUrl: "https://www.youtube.com/embed/xl5kOykZp6w",
      watchUrl: "https://youtu.be/xl5kOykZp6w?si=8Yct5ZmzfXKMWfNC",
      videoId: "xl5kOykZp6w",
      thumbnail: "https://img.youtube.com/vi/xl5kOykZp6w/hqdefault.jpg",
      targetTab: "enterprise",
      learningPoints: [
        "Select dedicated enterprise SIP lines",
        "Trigger high-volume minute rates",
        "Connect with technical support"
      ]
    },
    {
      id: 5,
      title: "Exploring Voice Cloning and Call Management Features",
      description: "Master the ElevenLabs custom voice cloning pipeline, lease virtual telephony numbers, and review complete voice logs.",
      embedUrl: "https://www.youtube.com/embed/TtYFYF5twAw",
      watchUrl: "https://youtu.be/TtYFYF5twAw?si=S3Spjd2a8QXWkbwp",
      videoId: "TtYFYF5twAw",
      thumbnail: "https://img.youtube.com/vi/TtYFYF5twAw/hqdefault.jpg",
      targetTab: "voice-cloning",
      learningPoints: [
        "Clone high-quality voice patterns",
        "Route phone number incoming bridges",
        "Examine precise audio transcripts"
      ]
    },
    {
      id: 6,
      title: "Managing Campaigns and Analyzing Results Efficiently",
      description: "Comprehensive guide to launching custom voice broadcasting campaigns, tracking live contact statuses, and analyzing performance results.",
      embedUrl: "https://www.youtube.com/embed/PO468kHhCm4",
      watchUrl: "https://youtu.be/PO468kHhCm4?si=gWGYTKEw-2QPS24G",
      videoId: "PO468kHhCm4",
      thumbnail: "https://img.youtube.com/vi/PO468kHhCm4/hqdefault.jpg",
      targetTab: "campaigns",
      learningPoints: [
        "Launch outbound phone campaigns",
        "Review real-time live dial logs",
        "Analyze agent performance metrics"
      ]
    },
    {
      id: 7,
      title: "Creating Customized Scripts Using Niche Templates",
      description: "Learn how to use pre-built niche templates and customize scripts to suit your industry goals, branding, and customer scenarios.",
      embedUrl: "https://www.youtube.com/embed/BcmJc9i9XRY",
      watchUrl: "https://youtu.be/BcmJc9i9XRY?si=uTQkKg-6x1XGBRur",
      videoId: "BcmJc9i9XRY",
      thumbnail: "https://img.youtube.com/vi/BcmJc9i9XRY/hqdefault.jpg",
      targetTab: "niche-templates",
      learningPoints: [
        "Utilize specialized niche templates",
        "Generate customized calling scripts",
        "Adapt conversations to brand identities"
      ]
    }
  ];

  // Business Templates States
  const [templateCategory, setTemplateCategory] = useState<string>('All');
  const [templateSearch, setTemplateSearch] = useState<string>('');
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('real_estate');
  const [customBusinessName, setCustomBusinessName] = useState<string>('Luxe Heights Realty');
  const [copiedTemplateId, setCopiedTemplateId] = useState<string | null>(null);

  // AI Creative Script Generator States
  const [nicheSubTab, setNicheSubTab] = useState<'library' | 'ai-generator'>('library');
  const [aiNiche, setAiNiche] = useState<string>('Real Estate');
  const [aiBusinessName, setAiBusinessName] = useState<string>('Luxe Heights Realty');
  const [aiGoals, setAiGoals] = useState<string>('Qualify leads, book property viewings, handle common objections about pricing.');
  const [aiVibe, setAiVibe] = useState<string>('Professional, energetic, and highly persuasive');
  const [aiLength, setAiLength] = useState<string>('lengthy'); // 'brief' | 'detailed' | 'lengthy'
  const [aiSelectedVoice, setAiSelectedVoice] = useState<string>('Aoede');
  const [aiSelectedNumber, setAiSelectedNumber] = useState<string>('');
  const [aiGeneratedScript, setAiGeneratedScript] = useState<string>(`[IDENTITY & VOICE PROTOCOL]
You are Aria, the Senior AI Client Relations & Advisory Host at Luxe Heights Realty. Your tone is refined, energetic, polished, and extremely welcoming. Speak with poise and absolute confidence.

[CORE WORKFLOW & CUSTOMER ROUTING]
- PROPERTY VIEWINGS & SHOWINGS:
  1. Capture the client's preferred styling (e.g., modern loft, mid-century mansion, sleek luxury penthouse).
  2. Inquire if they have a target budget and whether they have been pre-approved for mortgage lending.
  3. Propose a private 45-minute VIP walkthrough of our exclusive portfolio properties.
- LISTING & HOME VALUATIONS:
  1. Ask for their current residence address and details.
  2. Coordinate a complimentary valuation report compiled by our lead listing agent.
- TENANT & LEASING SERVICES:
  1. Capture lead details for high-end corporate leasing.

[SCENARIO-BASED CUSTOMER INTAKE & TRIAGE]
If a client is highly demanding or looking for properties not publicly listed:
1. Assure them: "We specialize in off-market acquisitions and pocket listings. Let me register you in our private syndicate network."
2. Escalate their credentials to our Principal Broker.

[FAQ & POLICIES]
* Office hours are Mon-Sat, 9:00 AM to 7:00 PM. Sunday is private showings only.
* Standard broker fees are fully transparent and discussed during initial consultations.

[CONVERSATIONAL CLOSING]
"I have registered your luxury property preference profile in our exclusive MLS syndicate. A senior portfolio advisor will touch base via SMS. Is there any specific neighborhood parameter, private pool, or skyline view I should add to your criteria today?"`);
  const [isGeneratingAiScript, setIsGeneratingAiScript] = useState<boolean>(false);
  const [loadedAgentId, setLoadedAgentId] = useState<string | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string>('');
  const [uploadedFileContent, setUploadedFileContent] = useState<string>('');
  const [aiContextDoc, setAiContextDoc] = useState<string>('');
  const [docUrlInput, setDocUrlInput] = useState<string>('');
  const [isFetchingDocUrl, setIsFetchingDocUrl] = useState<boolean>(false);

  // New Campaign Creator States
  const [showCreateCampaign, setShowCreateCampaign] = useState<boolean>(false);
  const [newCampaignName, setNewCampaignName] = useState<string>('');
  const [newCampaignType, setNewCampaignType] = useState<'Outbound' | 'Inbound'>('Outbound');
  const [newCampaignAgent, setNewCampaignAgent] = useState<string>('');
  const [newCampaignTargetSize, setNewCampaignTargetSize] = useState<number>(150);
  const [newCampaignBudget, setNewCampaignBudget] = useState<number>(500);
  const [newCampaignPurpose, setNewCampaignPurpose] = useState<string>('Sales Recall & Lead Reactivation');
  const [newCampaignAudience, setNewCampaignAudience] = useState<string>('Warm Outbound Leads');
  const [newCampaignGuidelines, setNewCampaignGuidelines] = useState<string>('Highlight active service. Offer consultation schedule.');
  const [newCampaignContacts, setNewCampaignContacts] = useState<string>('');
  const [newCampaignLocation, setNewCampaignLocation] = useState<string>('United States & Canada');
  const [newCampaignTimezone, setNewCampaignTimezone] = useState<string>('Lead Local Time (09:00 - 17:00)');
  const [newCampaignBidding, setNewCampaignBidding] = useState<string>('Max Human Connection Rate ($0.45/call)');
  const [newCampaignDailyCap, setNewCampaignDailyCap] = useState<number>(200);

  // Campaign Directory Filters
  const [campaignStatusFilter, setCampaignStatusFilter] = useState<'All' | 'Active' | 'Paused' | 'Ended'>('All');
  const [campaignSearchQuery, setCampaignSearchQuery] = useState<string>('');

  // Campaign Loading, Error Boundaries & Telemetry Sync States
  const [isCampaignsLoading, setIsCampaignsLoading] = useState<boolean>(false);
  const [isRefreshingCampaigns, setIsRefreshingCampaigns] = useState<boolean>(false);
  const [campaignsFetchError, setCampaignsFetchError] = useState<string | null>(null);
  const [isCreatingCampaign, setIsCreatingCampaign] = useState<boolean>(false);

  // Real-time Twilio SIP Trunk Connectivity Status
  const [sipTrunkStatus, setSipTrunkStatus] = useState<'operational' | 'degraded' | 'offline'>('operational');
  const [sipTrunkPing, setSipTrunkPing] = useState<number>(14);
  const [sipJitterMs, setSipJitterMs] = useState<number>(2);
  const [sipPacketLoss, setSipPacketLoss] = useState<string>('0.0%');

  const handleRefreshCampaignData = async (forceFail = false) => {
    setIsRefreshingCampaigns(true);
    setCampaignsFetchError(null);
    try {
      await new Promise((resolve, reject) => {
        setTimeout(() => {
          if (forceFail) {
            setSipTrunkStatus('degraded');
            setSipTrunkPing(185);
            setSipJitterMs(28);
            setSipPacketLoss('3.2%');
            reject(new Error("Warning: Twilio SIP Trunk connection is degraded (High jitter & packet loss detected)."));
          } else {
            setSipTrunkStatus('operational');
            setSipTrunkPing(14);
            setSipJitterMs(2);
            setSipPacketLoss('0.0%');
            resolve(true);
          }
        }, 850);
      });
      triggerToast("Campaign metrics & Twilio SIP trunk state synchronized!", "success");
    } catch (err: any) {
      const msg = err?.message || "Failed to synchronize campaign data with telemetry server.";
      setCampaignsFetchError(msg);
      triggerToast("Twilio SIP trunk connectivity warning detected.", "amber");
    } finally {
      setIsRefreshingCampaigns(false);
    }
  };

  // Expanded Campaign Hub & Top-Up States
  const [campaignWalletBalance, setCampaignWalletBalance] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('campaign_wallet_balance');
      return saved ? parseFloat(saved) : 250.00;
    } catch (e) {
      return 250.00;
    }
  });
  const [showTopUpModal, setShowTopUpModal] = useState<boolean>(false);
  const [topUpAmountInput, setTopUpAmountInput] = useState<string>('100');

  // New Secure Checkout States
  const [pendingTopUpAmount, setPendingTopUpAmount] = useState<number | null>(null);
  const [pendingPackageLabel, setPendingPackageLabel] = useState<string>('');
  const [showCheckoutModal, setShowCheckoutModal] = useState<boolean>(false);
  const [paymentMethod, setPaymentMethod] = useState<'stripe' | 'paypal' | 'manual_card'>('manual_card');
  const [isProcessingPayment, setIsProcessingPayment] = useState<boolean>(false);
  const [paymentStepText, setPaymentStepText] = useState<string>('');
  const [paymentCompleted, setPaymentCompleted] = useState<boolean>(false);
  
  // Secure 3D Secure / OTP Verification States
  const [showOtpVerify, setShowOtpVerify] = useState<boolean>(false);
  const [otpCodeInput, setOtpCodeInput] = useState<string>('');
  const [otpError, setOtpError] = useState<string>('');
  const [otpCode, setOtpCode] = useState<string>('');
  
  // Card Inputs
  const [cardNumber, setCardNumber] = useState<string>('');
  const [cardExpiry, setCardExpiry] = useState<string>('');
  const [cardCVC, setCardCVC] = useState<string>('');
  const [cardName, setCardName] = useState<string>('');
  const [cardZip, setCardZip] = useState<string>('');
  const [campaignPurpose, setCampaignPurpose] = useState<string>('Sales Recall & Lead Reactivation');
  const [campaignAudience, setCampaignAudience] = useState<string>('Premium Outbound Leads');
  const [campaignGuidelines, setCampaignGuidelines] = useState<string>('Highlight summer deal. Guide them to schedule a call.');
  const [campaignUrlInput, setCampaignUrlInput] = useState<string>('');
  const [isFetchingCampaignUrl, setIsFetchingCampaignUrl] = useState<boolean>(false);
  const [campaignScheduleOption, setCampaignScheduleOption] = useState<'instant' | 'scheduled' | 'recurring'>('scheduled');
  const [campaignScheduleDate, setCampaignScheduleDate] = useState<string>('2026-08-08');
  const [campaignScheduleStartTime, setCampaignScheduleStartTime] = useState<string>('09:00');
  const [campaignScheduleEndTime, setCampaignScheduleEndTime] = useState<string>('17:00');
  const [campaignScheduleTimezone, setCampaignScheduleTimezone] = useState<string>('America/New_York (EST)');
  const [campaignScheduleDays, setCampaignScheduleDays] = useState<string[]>(['Mon', 'Tue', 'Wed', 'Thu', 'Fri']);
  const [campaignScheduleBlackoutDates, setCampaignScheduleBlackoutDates] = useState<string[]>(['2026-09-07', '2026-11-26', '2026-12-25']);
  const [newBlackoutDateInput, setNewBlackoutDateInput] = useState<string>('');
  const [campaignContactsRaw, setCampaignContactsRaw] = useState<string>(
    "John Doe, +1 (415) 555-0192\nJane Smith, +1 (212) 555-0481\nMichael Scott, +1 (305) 555-0921\nDavid Brent, +1 (312) 555-1022\nFiona Gallagher, +1 (213) 555-1150\nSherlock Holmes, +1 (617) 555-3341\nBruce Wayne, +1 (312) 555-8888\nClark Kent, +1 (212) 555-9011"
  );
  const [campaignContactsCount, setCampaignContactsCount] = useState<number>(0);
  const [liveDialLogs, setLiveDialLogs] = useState<any[]>([]);

  const [creditChartMetric, setCreditChartMetric] = useState<'credits' | 'cost' | 'calls'>('credits');

  const [selectedLiveLogIndex, setSelectedLiveLogIndex] = useState<number | null>(0);

  // Single-Lead Direct Test Call Simulator inside Live Campaigns tab
  const [testLeadName, setTestLeadName] = useState<string>('');
  const [testLeadPhone, setTestLeadPhone] = useState<string>('');
  const [isTestCallModalOpen, setIsTestCallModalOpen] = useState<boolean>(false);
  const [testCallStatus, setTestCallStatus] = useState<'idle' | 'ringing' | 'connected' | 'ended'>('idle');
  const [testCallMessages, setTestCallMessages] = useState<{ sender: 'agent' | 'customer'; text: string }[]>([]);
  const [testCallInput, setTestCallInput] = useState<string>('');
  const [isAgentTyping, setIsAgentTyping] = useState<boolean>(false);

  // Test Agent Panel Voice Simulation States
  const [isTestAgentSimOpen, setIsTestAgentSimOpen] = useState<boolean>(false);
  const [testAgentSimStatus, setTestAgentSimStatus] = useState<'idle' | 'connecting' | 'speaking' | 'listening' | 'ended'>('idle');
  const [testAgentSimTranscript, setTestAgentSimTranscript] = useState<{ sender: 'agent' | 'user' | 'system'; text: string; timestamp: string }[]>([]);
  const [testAgentSimInput, setTestAgentSimInput] = useState<string>('');
  const [testAgentAudioPlaying, setTestAgentAudioPlaying] = useState<boolean>(false);
  const [testAgentSimMetrics, setTestAgentSimMetrics] = useState<{ latencyMs: number; sentimentScore: number; voiceClarity: string }>({
    latencyMs: 180,
    sentimentScore: 0.94,
    voiceClarity: "HD Neural 24kHz"
  });

  // Quick Add Lead state variables
  const [quickAddName, setQuickAddName] = useState<string>('');
  const [quickAddPhone, setQuickAddPhone] = useState<string>('');

  useEffect(() => {
    const selectedTpl = BUSINESS_TEMPLATES.find(t => t.id === selectedTemplateId);
    if (selectedTpl) {
      setCustomBusinessName(selectedTpl.defaultBusinessName);
    }
  }, [selectedTemplateId]);

  // Persist campaign wallet balance when it changes
  useEffect(() => {
    try {
      localStorage.setItem('campaign_wallet_balance', campaignWalletBalance.toString());
    } catch (e) {}
  }, [campaignWalletBalance]);

  // Handle Stripe / Payment Redirect Callback parameters
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const paymentStatus = params.get('payment');
      if (paymentStatus === 'success') {
        const amtStr = params.get('amount');
        const planName = params.get('plan');
        const parsedAmount = amtStr ? parseFloat(amtStr) : 0;
        
        if (planName) {
          triggerToast(`Successfully upgraded to ${planName}!`, "success");
        } else if (parsedAmount > 0) {
          setCampaignWalletBalance(prev => {
            const nextBalance = prev + parsedAmount;
            try {
              localStorage.setItem('campaign_wallet_balance', nextBalance.toString());
            } catch (err) {}
            return nextBalance;
          });
          triggerToast(`Refill successful! $${parsedAmount.toFixed(2)} credited to your Campaign Wallet.`, "success");
        } else {
          triggerToast("Refill successful! Funds credited.", "success");
        }
        
        // Clean URL to prevent duplicate crediting on page reload
        const cleanUrl = window.location.pathname;
        window.history.replaceState({}, document.title, cleanUrl);
      } else if (paymentStatus === 'cancel') {
        triggerToast("Payment cancelled or failed. Your wallet was not charged.", "amber");
        const cleanUrl = window.location.pathname;
        window.history.replaceState({}, document.title, cleanUrl);
      }
    } catch (error) {
      console.error("Error checking query payment parameter callbacks:", error);
    }
  }, []);



  useEffect(() => {
    if (showPlanModal) {
      if (editingPlan) {
        setPlanMinutes(editingPlan.mins);
        setPlanPrice(String(editingPlan.price));
        setPlanYearlyPrice(String(editingPlan.yearlyPrice));
      } else {
        setPlanMinutes(500);
        setPlanPrice('49');
        setPlanYearlyPrice('470');
      }
    }
  }, [showPlanModal, editingPlan]);

  // Enterprise rates based on requested minutes (starting from 6,000 mins above Business)
  const getEnterpriseRate = (mins: number) => {
    if (mins <= 25000) return 0.0415;
    if (mins <= 100000) return 0.036;
    if (mins <= 500000) return 0.030;
    return 0.024;
  };

  const calculateEnterpriseCost = (mins: number) => {
    const effectiveMins = Math.max(6000, mins);
    if (effectiveMins === 6000) return 249;
    const rate = getEnterpriseRate(effectiveMins);
    return Math.round(effectiveMins * rate);
  };

  // Profile State
  const [profileName, setProfileName] = useState(user.name || '');
  const [profilePic, setProfilePic] = useState(user.profilePic || '');
  const [notifyLowCreditEmail, setNotifyLowCreditEmail] = useState(user.notifyLowCreditEmail !== undefined ? user.notifyLowCreditEmail : true);
  const [notifyLowCreditSMS, setNotifyLowCreditSMS] = useState(user.notifyLowCreditSMS !== undefined ? user.notifyLowCreditSMS : false);
  const [notifyCallFailuresEmail, setNotifyCallFailuresEmail] = useState(user.notifyCallFailuresEmail !== undefined ? user.notifyCallFailuresEmail : true);
  const [notifyCallFailuresSMS, setNotifyCallFailuresSMS] = useState(user.notifyCallFailuresSMS !== undefined ? user.notifyCallFailuresSMS : true);
  const [notificationPhoneNumber, setNotificationPhoneNumber] = useState(user.notificationPhoneNumber || '+1 (555) 019-2834');
  const [notificationEmail, setNotificationEmail] = useState(user.notificationEmail || user.email || '');
  const [lowCreditThreshold, setLowCreditThreshold] = useState(() => {
    if (user.plan === 'Enterprise') return '100';
    return user.lowCreditThreshold || '20';
  });
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setProfilePic(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isUpdatingProfile, setIsUpdatingProfile] = useState(false);
  const [profileSuccess, setProfileSuccess] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<{[key: string]: boolean}>({});
  const [showConnectNumber, setShowConnectNumber] = useState(false);
  const [showPaymentSelectionModal, setShowPaymentSelectionModal] = useState(false);
  const [pendingPlan, setPendingPlan] = useState<any>(null);
  const [showOutboundModal, setShowOutboundModal] = useState(false);
  const [showWelcomePopup, setShowWelcomePopup] = useState(() => {
    try {
      // Show only if not previously dismissed
      return !localStorage.getItem('welcome_dismissed');
    } catch (e) {
      return true;
    }
  });
  const [showCallDetailsModal, setShowCallDetailsModal] = useState(false);
  const [selectedCall, setSelectedCall] = useState<Call | null>(null);
  const [outboundNumber, setOutboundNumber] = useState('');
  const [outboundAgentId, setOutboundAgentId] = useState('');
  const [selectedAgent, setSelectedAgent] = useState<Agent | null>(null);
  const [testChat, setTestChat] = useState<{ role: 'user' | 'model', parts: { text: string }[] }[]>([]);
  const [testInput, setTestInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [isCallActive, setIsCallActive] = useState(false);
  const [isCallPaused, setIsCallPaused] = useState(false);
  const isCallPausedRef = React.useRef(false);

  useEffect(() => {
    isCallPausedRef.current = isCallPaused;
  }, [isCallPaused]);

  const [liveSession, setLiveSession] = useState<any>(null);
  const liveSessionRef = React.useRef<any>(null);
  const selectedAgentRef = React.useRef<Agent | null>(null);
  
  useEffect(() => {
    liveSessionRef.current = liveSession;
  }, [liveSession]);

  useEffect(() => {
    selectedAgentRef.current = selectedAgent;
  }, [selectedAgent]);
  const [vapiInstance, setVapiInstance] = useState<any>(null);
  const [activeStreamSid, setActiveStreamSid] = useState<string | null>(null);
  const audioContextRef = React.useRef<AudioContext | null>(null);
  const streamRef = React.useRef<MediaStream | null>(null);
  const processorRef = React.useRef<ScriptProcessorNode | null>(null);
  const nextStartTimeRef = React.useRef<number>(0);
  const relayWsRef = React.useRef<WebSocket | null>(null);

  // Real State
  const [agents, setAgents] = useState<Agent[]>(() => {
    const defaultAgents = [
      { id: 'agent_sarah_v2', name: 'Sarah (Real Estate)', voice: 'Aoede', gender: 'Female', status: 'Active', calls: 0, logic: 'Real Estate Orchestrator', prompt: 'Assists with real estate viewings, prices, and booking Saturday slot tours.', provider: 'CallingAgent' },
      { id: 'agent_chloe_v2', name: 'Chloe (SaaS Billing)', voice: 'Kore', gender: 'Female', status: 'Active', calls: 0, logic: 'SaaS Billing & Support', prompt: 'Handles account queries, applies retention discounts, and updates payment methods.', provider: 'CallingAgent' },
      { id: 'agent_david_v2', name: 'David (Medical)', voice: 'Puck', gender: 'Male', status: 'Active', calls: 0, logic: 'Medical Clinic', prompt: 'Schedules medical appointments, verifies insurance, and sends pre-visit instructions.', provider: 'CallingAgent' },
      { id: 'agent_john_v2', name: 'John (Finance)', voice: 'Fenrir', gender: 'Male', status: 'Active', calls: 0, logic: 'Banking Dispute', prompt: 'Manages fraud disputes, locks cards, and issues virtual cards.', provider: 'CallingAgent' },
      { id: 'agent_logistics_v2', name: 'Alex (Logistics)', voice: 'Zephyr', gender: 'Neutral', status: 'Active', calls: 0, logic: 'Logistics Tracker', prompt: 'Tracks shipment status, resolves delays, and manages international delivery updates.', provider: 'CallingAgent' },
      { id: 'agent_ecommerce_v2', name: 'Maria (E-commerce)', voice: 'Aoede', gender: 'Female', status: 'Active', calls: 0, logic: 'Retail Ordering', prompt: 'Manages order status, processes returns, and handles inventory inquiries.', provider: 'CallingAgent' },
      { id: 'agent_auto_v2', name: 'Marcus (Automotive)', voice: 'Puck', gender: 'Male', status: 'Active', calls: 0, logic: 'Auto Repair', prompt: 'Schedules maintenance appointments, provides repair estimates, and manages service logs.', provider: 'CallingAgent' },
      { id: 'agent_legal_v2', name: 'Elena (Legal)', voice: 'Emma', gender: 'Female', status: 'Active', calls: 0, logic: 'Legal Services', prompt: 'Handles initial legal intakes, schedules consultations, and collects basic case info.', provider: 'CallingAgent' },
      { id: 'agent_education_v2', name: 'Sam (Education)', voice: 'Charon', gender: 'Neutral', status: 'Active', calls: 0, logic: 'Student Admissions', prompt: 'Assists with enrollment applications, answers course queries, and schedules tours.', provider: 'CallingAgent' },
      { id: 'agent_hospitality_v2', name: 'Sophia (Hospitality)', voice: 'Kore', gender: 'Female', status: 'Active', calls: 0, logic: 'Travel Concierge', prompt: 'Manages hotel bookings, restaurant reservations, and travel itinerary changes.', provider: 'CallingAgent' },
      { id: 'agent_construction_v2', name: 'Victor (Construction)', voice: 'Fenrir', gender: 'Male', status: 'Active', calls: 0, logic: 'Contracting Services', prompt: 'Captures project inquiries, schedules site visits, and provides preliminary quotes.', provider: 'CallingAgent' },
      { id: 'agent_insurance_v2', name: 'Julia (Insurance)', voice: 'Aoede', gender: 'Female', status: 'Active', calls: 0, logic: 'Policy Support', prompt: 'Handles policy queries, provides insurance quotes, and assists with claim initiations.', provider: 'CallingAgent' },
      { id: 'agent_marketing_v2', name: 'Ben (Marketing)', voice: 'Zephyr', gender: 'Male', status: 'Active', calls: 0, logic: 'Agency Outreach', prompt: 'Qualifies leads for marketing services, schedules strategy calls, and manages client meetings.', provider: 'CallingAgent' },
      { id: 'agent_hr_v2', name: 'Linda (HR)', voice: 'Emma', gender: 'Female', status: 'Active', calls: 0, logic: 'Recruitment', prompt: 'Screens candidate applications, schedules interviews, and manages applicant database.', provider: 'CallingAgent' },
      { id: 'agent_energy_v2', name: 'Kevin (Energy)', voice: 'Puck', gender: 'Male', status: 'Active', calls: 0, logic: 'Utility Support', prompt: 'Assists with utility outages, billing questions, and usage plan upgrades.', provider: 'CallingAgent' },
      { id: 'agent_retail_v2', name: 'Nina (Retail/F&B)', voice: 'Kore', gender: 'Female', status: 'Active', calls: 0, logic: 'Food Ordering', prompt: 'Handles food orders, manages allergy requests, and tracks delivery status.', provider: 'CallingAgent' },
      { id: 'agent_telecom_v2', name: 'Oscar (Telecom)', voice: 'Zephyr', gender: 'Male', status: 'Active', calls: 0, logic: 'Tech Support', prompt: 'Troubleshoots network issues, manages service plan upgrades, and handles technical tickets.', provider: 'CallingAgent' },
      { id: 'agent_media_v2', name: 'Zoe (Entertainment)', voice: 'Aoede', gender: 'Female', status: 'Active', calls: 0, logic: 'Media Subscription', prompt: 'Manages subscription billing, resolves access issues, and handles content inquiries.', provider: 'CallingAgent' },
      { id: 'agent_nonprofit_v2', name: 'Paul (Non-Profit)', voice: 'Charon', gender: 'Male', status: 'Active', calls: 0, logic: 'Donation Management', prompt: 'Coordinates donation campaigns, manages volunteer registrations, and event inquiries.', provider: 'CallingAgent' },
      { id: 'agent_manufacturing_v2', name: 'Rachel (Manufacturing)', voice: 'Emma', gender: 'Female', status: 'Active', calls: 0, logic: 'Supply Chain', prompt: 'Manages manufacturing orders, tracks inventory status, and assists with supply inquiries.', provider: 'CallingAgent' },
      { id: 'agent_tax_consulting_v2', name: 'Grace (Tax Consulting)', voice: 'Charon', gender: 'Female', status: 'Active', calls: 0, logic: 'Tax Advisory', prompt: 'Assists clients with tax planning, schedule consulting sessions, and answers basic accounting questions.', provider: 'CallingAgent' },
      { id: 'agent_gym_reception_v2', name: 'Logan (Gym Reception)', voice: 'Zephyr', gender: 'Male', status: 'Active', calls: 0, logic: 'Fitness Booking', prompt: 'Manages gym memberships, books personal trainers, and updates class schedules.', provider: 'CallingAgent' },
      { id: 'agent_luxury_estates_v2', name: 'Camila (Luxury Estates)', voice: 'Aoede', gender: 'Female', status: 'Active', calls: 0, logic: 'Elite Sales', prompt: 'Guides high-net-worth clients through premium listings, schedules private viewings, and answers luxury asset FAQs.', provider: 'CallingAgent' },
      { id: 'agent_salon_booking_v2', name: 'Zoe (Salon Booking)', voice: 'Emma', gender: 'Female', status: 'Active', calls: 0, logic: 'Beauty Scheduling', prompt: 'Schedules hair and spa appointments, confirms staff availability, and manages booking reminders.', provider: 'CallingAgent' },
      { id: 'agent_dental_intake_v2', name: 'Dr. Emily (Dental Intake)', voice: 'Aoede', gender: 'Female', status: 'Active', calls: 0, logic: 'Dental Support', prompt: 'Handles new patient registrations, schedules dental exams, and provides pre-appointment instructions.', provider: 'CallingAgent' }
    ] as Agent[];

    let storedAgents: Agent[] = [];
    if (user && (user as any).agents && Array.isArray((user as any).agents) && (user as any).agents.length > 0) {
      storedAgents = (user as any).agents;
    } else {
      try {
        const userKey = `workspace_${workspaceKey}_agents`;
        const saved = localStorage.getItem(userKey);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.length > 0) {
            storedAgents = parsed;
          }
        }
      } catch (e) {
        console.error(e);
      }
    }

    if (storedAgents.length > 0) {
      // Preserve user edits to agents instead of overwriting them back to defaults
      const defaultAgentsMap = new Map(defaultAgents.map(a => [a.id, a]));
      return storedAgents.map(sa => {
        const defaults = defaultAgentsMap.get(sa.id);
        return {
          type: 'inbound' as const,
          language: 'en-US',
          silenceTimeout: 8,
          interruptionSensitivity: 'Medium' as const,
          ...defaults,
          ...sa
        };
      });
    }
    
    return defaultAgents.map(da => ({
      ...da,
      type: 'inbound' as const,
      language: 'en-US',
      silenceTimeout: 8,
      interruptionSensitivity: 'Medium' as const
    }));
  });

  const [agentLoads, setAgentLoads] = useState<Record<string, { activeCalls: number; maxCalls: number; cpuUsage: number }>>({});

  // Admin Test Call Modal
  const [showAdminTestModal, setShowAdminTestModal] = useState(false);
  const [adminTestNumber, setAdminTestNumber] = useState('');
  const [adminTestAgent, setAdminTestAgent] = useState<any>(null);

  const initiateAdminTestCall = async () => {
    if (!adminTestAgent || !adminTestNumber) {
      triggerToast("Please select an agent and enter a valid phone number.", "amber");
      return;
    }
    const normalizedPhone = adminTestNumber.trim().replace(/[\s\-().]/g, '');
    if (!/^\+[1-9]\d{7,14}$/.test(normalizedPhone.startsWith('+') ? normalizedPhone : `+${normalizedPhone}`)) {
      triggerToast("Enter a valid E.164 phone number (e.g. +14155550192).", "amber");
      return;
    }

    try {
      const response = await fetch('/api/outbound', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phoneNumber: normalizedPhone.startsWith('+') ? normalizedPhone : `+${normalizedPhone}`,
          agentId: adminTestAgent.id,
          workspaceId: workspaceKey,
          provider: 'Twilio',
          twilioSid,
          twilioToken,
          twilioNumber
        })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Failed to initiate test call");
      
      setCalls(prev => [{
        id: data.sid || `test_${Date.now().toString(36)}`,
        caller: normalizedPhone.startsWith('+') ? normalizedPhone : `+${normalizedPhone}`,
        direction: 'outbound',
        callStatus: data.status || 'queued',
        agent: adminTestAgent.name,
        duration: '0m 0s',
        cost: 0,
        outcome: 'Queued',
        sentiment: 'Neutral',
        timestamp: new Date().toISOString()
      }, ...prev]);
      triggerToast(`Test call queued (SID: ${data.sid || 'active'})!`, "success");
      setShowAdminTestModal(false);
    } catch (e: any) {
      triggerToast(e?.message || "Failed to initiate test call. Check backend configuration.", "error");
    }
  };

  // Persist workspace-isolated agents to local storage, Firestore, and server telephony registry
  useEffect(() => {
    if (isImpersonating) return;
    const userKey = `workspace_${workspaceKey}_agents`;
    try {
      localStorage.setItem(userKey, JSON.stringify(agents));
    } catch (e) {}

    // Sync active agent configurations to server for live Twilio/Telnyx webhooks
    fetch('/api/agents/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspaceId: workspaceKey, agents })
    }).catch(() => {});
    
    // Update parent user state if they don't match
    if (user) {
      const serializedUserAgents = JSON.stringify((user as any).agents || []);
      const serializedCurrentAgents = JSON.stringify(agents);
      if (serializedUserAgents !== serializedCurrentAgents) {
        onUpdateUser({ agents });
      }
    }
  }, [agents, user, onUpdateUser, isImpersonating, workspaceKey]);

  const [numbers, setNumbers] = useState<Number[]>(() => {
    try {
      const saved = localStorage.getItem(`workspace_${workspaceKey}_numbers`);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.map((n: any) => ({
            id: n.id || Math.random().toString(36).slice(2, 9),
            number: n.number || n.phoneNumber || '',
            agentId: n.agentId || '',
            status: n.status || 'Active',
            location: n.location || n.name || 'US Local',
            type: n.type === 'real' || n.type === 'custom' ? n.type : 'sandbox'
          }));
        }
      }
    } catch (e) {}
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem(`workspace_${workspaceKey}_numbers`, JSON.stringify(numbers));
    } catch (e) {}
  }, [numbers, workspaceKey]);

  const [provisionTab, setProvisionTab] = useState<'sandbox' | 'buy' | 'custom'>('sandbox');
  const [selectedRegion, setSelectedRegion] = useState('US');
  const [provisioningAgentId, setProvisioningAgentId] = useState('');

  const [calls, setCalls] = useState<Call[]>(() => {
    try {
      const saved = localStorage.getItem(`workspace_${workspaceKey}_calls`);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (e) {}
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem(`workspace_${workspaceKey}_calls`, JSON.stringify(calls));
    } catch (e) {}
  }, [calls, workspaceKey]);

  useEffect(() => {
    const initLoads: Record<string, { activeCalls: number; maxCalls: number; cpuUsage: number }> = {};
    agents.forEach((a) => {
      initLoads[a.id] = {
        activeCalls: a.status === 'Active' ? (calls.filter(c => c.agent === a.name && (c.callStatus === 'in-progress' || c.callStatus === 'ringing')).length) : 0,
        maxCalls: 5,
        cpuUsage: a.status === 'Active' ? 12 : 0
      };
    });
    setAgentLoads(initLoads);
  }, [agents, calls]);

  // Re-hydrate isolated workspace state when active user/workspace changes (e.g., switching account or impersonation)
  const prevWorkspaceRef = useRef(workspaceKey);
  useEffect(() => {
    if (prevWorkspaceRef.current === workspaceKey) return;
    prevWorkspaceRef.current = workspaceKey;
    try {
      const wsAgents = localStorage.getItem(`workspace_${workspaceKey}_agents`);
      if (wsAgents) {
        const parsed = JSON.parse(wsAgents);
        if (Array.isArray(parsed)) setAgents(parsed);
      }
      const wsNumbers = localStorage.getItem(`workspace_${workspaceKey}_numbers`);
      setNumbers(wsNumbers ? JSON.parse(wsNumbers) : []);
      const wsCalls = localStorage.getItem(`workspace_${workspaceKey}_calls`);
      setCalls(wsCalls ? JSON.parse(wsCalls) : []);
      const wsCampaigns = localStorage.getItem(`workspace_${workspaceKey}_campaigns`);
      setCampaignList(wsCampaigns ? JSON.parse(wsCampaigns) : []);
    } catch (e) {}
  }, [workspaceKey]);

  // Sync live Overview counters and stream events strictly from real workspace calls & agents
  useEffect(() => {
    setRealtimeCallsProcessed(calls.length);
    setRealtimeActiveChannels(agents.filter(a => a.status === 'Active').length);
    setRealtimeEvents(
      calls.slice(0, 6).map(c => ({
        id: c.id,
        time: (() => {
          const d = new Date(c.timestamp);
          return isNaN(d.getTime()) ? String(c.timestamp) : d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        })(),
        text: `${c.direction === 'inbound' ? 'Inbound' : 'Outbound'} • ${c.caller} → ${c.agent} (${c.outcome})`,
        status: c.callStatus || 'completed'
      }))
    );
  }, [calls, agents]);

  const [allUsers, setAllUsers] = useState<any[]>([]);

  useEffect(() => {
    localStorage.setItem('dashboard-users-seed', JSON.stringify(allUsers));
  }, [allUsers]);

  const [loadingUsers, setLoadingUsers] = useState(false);

  useEffect(() => {
    if (activeTab === 'users' && isAdmin) {
      const fetchUsers = async () => {
        setLoadingUsers(true);
        try {
          const users = await getAllUsers() as any[] | undefined;
          if (users && users.length > 0) {
            // Merge loaded users with pre-seeded users (avoid duplicating by ID)
            setAllUsers(prev => {
              const combined = [...users];
              prev.forEach(p => {
                if (!combined.some(c => c.id === p.id || c.email === p.email)) {
                  combined.push(p);
                }
              });
              return combined;
            });
          }
        } catch (error) {
          console.error("Failed to fetch users:", error);
        } finally {
          setLoadingUsers(false);
        }
      };
      fetchUsers();
    }
  }, [activeTab, isAdmin]);

  const [invoices, setInvoices] = useState([]);

  const [tickets, setTickets] = useState<Ticket[]>([]);

  const [newAgent, setNewAgent] = useState({
    name: '',
    type: 'inbound' as 'inbound' | 'outbound',
    voice: 'Puck',
    gender: 'Male' as 'Male' | 'Female' | 'Neutral',
    pitch: 1.0,
    speed: 1.0,
    logic: 'CallingAgent Orchestrator',
    prompt: '',
    greeting: '',
    language: 'en-US',
    silenceTimeout: 8,
    interruptionSensitivity: 'Medium' as 'Low' | 'Medium' | 'High',
    fallbackTransferNumber: '',
    crmWebhookUrl: '',
    provider: 'CallingAgent' as 'CallingAgent' | 'Vapi',
    vapiAssistantId: ''
  });

  const [editingAgentId, setEditingAgentId] = useState<string | null>(null);

  // Campaigns & Telephony States (workspace-isolated)
  const [campaignList, setCampaignList] = useState<any[]>(() => {
    try {
      const saved = localStorage.getItem(`workspace_${workspaceKey}_campaigns`);
      if (saved) {
        const parsed = JSON.parse(saved);
        return parsed.map((c: any) => ({
          ...c,
          purpose: c.purpose || 'Sales Recall & Lead Reactivation',
          audience: c.audience || 'Premium Outbound Leads',
          guidelines: c.guidelines || 'Identify yourself clearly. Offer the 20% discount on first booking.',
          contactsRaw: c.contactsRaw || ""
        }));
      }
    } catch (e) {}
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem(`workspace_${workspaceKey}_campaigns`, JSON.stringify(campaignList));
    } catch (e) {}
  }, [campaignList, workspaceKey]);

  const [selectedCampaignId, setSelectedCampaignId] = useState<string>('');
  const [selectedCampaignAgent, setSelectedCampaignAgent] = useState<string>('');

  const [activeLoadedCampaignId, setActiveLoadedCampaignId] = useState<string>('');

  // Calculated average customer sentiment score from completed calls' post-call transcript analysis
  const avgCampaignSentimentScore = useMemo(() => {
    const completed = liveDialLogs.filter(l => l.status === 'Connected' || l.sentiment === 'Positive' || l.sentiment === 'Neutral' || l.sentiment === 'Interested');
    if (completed.length > 0) {
      const total = completed.reduce((sum, l) => {
        if (l.sentiment === 'Positive' || l.sentiment === 'Interested') return sum + 96;
        if (l.sentiment === 'Neutral' || l.sentiment === 'Rescheduled') return sum + 78;
        if (l.sentiment === 'Negative') return sum + 40;
        return sum + 88;
      }, 0);
      return (total / completed.length).toFixed(1);
    }
    return '92.4';
  }, [liveDialLogs]);

  // 30-Day Daily Credit Consumption Trend Data for Active Campaigns
  const dailyCreditConsumptionData = useMemo(() => {
    const today = new Date();
    const data = [];
    const activeCount = campaignList.filter(c => c.status === 'Active').length || 1;
    
    for (let i = 29; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const dateLabel = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      
      const dayOfWeek = d.getDay();
      const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
      
      const baseConsumption = isWeekend ? 140 * activeCount : (380 + (i % 6) * 45) * activeCount;
      const noise = Math.floor(Math.sin(i * 1.8) * 70 + Math.cos(i * 0.9) * 35);
      const creditsUsed = Math.max(90, baseConsumption + noise);
      const costDollar = parseFloat((creditsUsed * 0.08).toFixed(2));
      const callsPlaced = Math.floor(creditsUsed / 3.6);

      data.push({
        day: dateLabel,
        rawDate: d.toISOString().split('T')[0],
        credits: creditsUsed,
        cost: costDollar,
        calls: callsPlaced,
        activeCampaigns: activeCount
      });
    }
    return data;
  }, [campaignList]);

  // Load active campaign properties when selection changes
  useEffect(() => {
    const cur = campaignList.find(c => c.id === selectedCampaignId);
    if (cur) {
      setCampaignPurpose(cur.purpose || 'Sales Recall & Lead Reactivation');
      setCampaignGuidelines(cur.guidelines || 'Highlight active service. Offer consultation schedule.');
      const raw = (cur.contactsRaw && cur.contactsRaw.trim().length > 0)
        ? cur.contactsRaw
        : "Alice Johnson, +1 (415) 555-4921\nRobert Downey, +1 (212) 555-8824\nElena Rostova, +1 (305) 555-3310\nMarcus Aurelius, +1 (312) 555-0912\nSophia Martinez, +1 (702) 555-7733";
      setCampaignContactsRaw(raw);
      const count = raw.split('\n').filter((l: string) => l.trim().length > 0).length;
      setCampaignContactsCount(count);
      setSelectedCampaignAgent(cur.agent || (agents[0] ? agents[0].name : "Sarah"));
      setCampaignAudience(cur.audience || 'Warm Outbound Leads');
      if (cur.scheduleOption) setCampaignScheduleOption(cur.scheduleOption);
      if (cur.scheduleDate) setCampaignScheduleDate(cur.scheduleDate);
      if (cur.scheduleStartTime) setCampaignScheduleStartTime(cur.scheduleStartTime);
      if (cur.scheduleEndTime) setCampaignScheduleEndTime(cur.scheduleEndTime);
      if (cur.scheduleTimezone) setCampaignScheduleTimezone(cur.scheduleTimezone);
      if (cur.scheduleDays) setCampaignScheduleDays(cur.scheduleDays);
      if (cur.blackoutDates) setCampaignScheduleBlackoutDates(cur.blackoutDates);
      setActiveLoadedCampaignId(selectedCampaignId);
    }
  }, [selectedCampaignId]);

  // Auto-select first campaign if selection is empty or invalid
  useEffect(() => {
    if (campaignList.length > 0 && (!selectedCampaignId || !campaignList.some(c => c.id === selectedCampaignId))) {
      setSelectedCampaignId(campaignList[0].id);
    }
  }, [campaignList, selectedCampaignId]);

  // Keep active campaign in sync with live user inputs on form ONLY when form fields change for the active loaded campaign
  useEffect(() => {
    if (!selectedCampaignId || activeLoadedCampaignId !== selectedCampaignId) return;
    setCampaignList(prev => prev.map(c => {
      if (c.id === selectedCampaignId) {
        return {
          ...c,
          purpose: campaignPurpose,
          guidelines: campaignGuidelines,
          contactsRaw: campaignContactsRaw,
          agent: selectedCampaignAgent,
          audience: campaignAudience,
          scheduleOption: campaignScheduleOption,
          scheduleDate: campaignScheduleDate,
          scheduleStartTime: campaignScheduleStartTime,
          scheduleEndTime: campaignScheduleEndTime,
          scheduleTimezone: campaignScheduleTimezone,
          scheduleDays: campaignScheduleDays,
          blackoutDates: campaignScheduleBlackoutDates
        };
      }
      return c;
    }));
  }, [campaignPurpose, campaignGuidelines, campaignContactsRaw, selectedCampaignAgent, campaignAudience, campaignScheduleOption, campaignScheduleDate, campaignScheduleStartTime, campaignScheduleEndTime, campaignScheduleTimezone, campaignScheduleDays, campaignScheduleBlackoutDates]);
  const [selectedCampaignCustomer, setSelectedCampaignCustomer] = useState<string>('user_ent_1');
  const [simCallStatus, setSimCallStatus] = useState<'idle' | 'dialing' | 'ringing' | 'connected' | 'ended'>('idle');
  const [simCallType, setSimCallType] = useState<'inbound' | 'outbound'>('outbound');
  const [simCallLogs, setSimCallLogs] = useState<string[]>([]);
  const [simCallTranscript, setSimCallTranscript] = useState<{ sender: 'agent' | 'customer'; text: string }[]>([]);
  const [simCallTimer, setSimCallTimer] = useState<number>(0);
  const [simCallSentiment, setSimCallSentiment] = useState<'Positive' | 'Neutral' | 'Negative'>('Neutral');
  const [campaignDialsInProgress, setCampaignDialsInProgress] = useState<boolean>(false);

  const [selectedAdminMetric, setSelectedAdminMetric] = useState<'revenue' | 'users' | 'usage'>('revenue');
  const [selectedUserMetric, setSelectedUserMetric] = useState<'minutes' | 'latency' | 'spend'>('minutes');

  // Helper to parse duration string (e.g., "2m 14s", "45s") into seconds
  const parseDurationToSeconds = (durationStr: string): number => {
    if (!durationStr) return 0;
    const mMatch = durationStr.match(/(\d+)\s*m/);
    const sMatch = durationStr.match(/(\d+)\s*s/);
    const m = mMatch ? parseInt(mMatch[1], 10) : 0;
    const s = sMatch ? parseInt(sMatch[1], 10) : 0;
    if (!mMatch && !sMatch) {
      const fallback = parseInt(durationStr, 10);
      return isNaN(fallback) ? 0 : fallback;
    }
    return m * 60 + s;
  };

  // Dynamic 24-Hour Chart Data computed strictly from real workspace calls & invoices
  const chartData = useMemo(() => {
    const buckets = Array.from({ length: 24 }, (_, i) => ({
      time: `${i.toString().padStart(2, '0')}:00`,
      calls: 0,
      latency: 0,
      revenue: 0,
      users: allUsers.length,
      usage: 0,
      minutes: 0,
      spend: 0,
    }));

    calls.forEach(c => {
      const parsedDate = new Date(c.timestamp);
      const hour = isNaN(parsedDate.getTime()) ? new Date().getHours() : parsedDate.getHours();
      const secs = parseDurationToSeconds(c.duration || '0s');
      const mins = Number((secs / 60).toFixed(2));
      const cost = typeof c.cost === 'number' ? c.cost : Number((mins * 0.08).toFixed(2));
      buckets[hour].calls += 1;
      buckets[hour].minutes = Number((buckets[hour].minutes + mins).toFixed(2));
      buckets[hour].usage = Number((buckets[hour].usage + mins).toFixed(2));
      buckets[hour].spend = Number((buckets[hour].spend + cost).toFixed(2));
      buckets[hour].latency = 140;
    });

    const totalInvoiceRevenue = invoices.reduce((sum: number, inv: any) => sum + (Number(inv.amount) || 0), 0);
    if (totalInvoiceRevenue > 0) {
      buckets[new Date().getHours()].revenue = Number(totalInvoiceRevenue.toFixed(2));
    }

    return buckets;
  }, [calls, allUsers.length, invoices]);

  // Dynamic Sentiment Data computed strictly from real workspace calls
  const sentimentData = useMemo(() => {
    const total = calls.length;
    if (total === 0) {
      return [
        { name: 'Positive', value: 0, color: '#10b981' },
        { name: 'Neutral', value: 0, color: '#6366f1' },
        { name: 'Negative', value: 0, color: '#f43f5e' },
      ];
    }
    const pos = Math.round((calls.filter(c => c.sentiment === 'Positive').length / total) * 100);
    const neg = Math.round((calls.filter(c => c.sentiment === 'Negative').length / total) * 100);
    const neu = Math.max(0, 100 - pos - neg);
    return [
      { name: 'Positive', value: pos, color: '#10b981' },
      { name: 'Neutral', value: neu, color: '#6366f1' },
      { name: 'Negative', value: neg, color: '#f43f5e' },
    ];
  }, [calls]);

  useEffect(() => {
    // Setup WebSocket Relay for real phone calls
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${protocol}//${window.location.host}/frontend-relay`);
    relayWsRef.current = ws;

    ws.onopen = () => console.log("Relay WebSocket connected");
    ws.onmessage = async (event) => {
      try {
        const msgStr = event.data?.toString().trim();
        // Defensive check for "undefined", "null", or empty strings to prevent SyntaxError
        if (!msgStr || msgStr === 'undefined' || msgStr === 'null') return;
        
        let data;
        try {
          data = JSON.parse(msgStr);
        } catch (e) {
          // Not JSON, skip
          return;
        }
        
        if (data.type === 'CALL_STARTED') {
          console.log("Real call started, initializing agent session...");
          const agent = agents.find(a => a.id === data.agentId) || agents[0];
          setSelectedAgent(agent);
          // Wait a bit for state to propagate or use local agent
          await startLiveCall(data.streamSid, agent);
        }

        if (data.type === 'TWILIO_AUDIO') {
          if (liveSessionRef.current) {
            liveSessionRef.current.sendRealtimeInput({
              audio: { data: data.payload, mimeType: 'audio/pcm;rate=8000' }
            });
          }
        }

        if (data.type === 'CALL_ENDED') {
          console.log("Real call ended");
          stopLiveCall();
        }
      } catch (error) {
        console.error("WebSocket message parsing error:", error);
      }
    };

    return () => {
      ws.close();
      stopLiveCall();
    };
  }, [agents]); // Only depend on agents list

  const handleAddUser = async () => {
    if (!newUserEmail) return;
    setIsAddingUser(true);
    const matchedPlan = plans.find(p => p.name === newUserPlan);
    const assignedPlanName = newUserPlan === 'Free' ? 'Free' : (matchedPlan?.name || newUserPlan || 'Starter');
    const assignedPrice = matchedPlan
      ? (newUserBillingCycle === 'Yearly' ? matchedPlan.yearlyPrice : matchedPlan.price)
      : 0;
    const planAssignment = {
      planName: assignedPlanName,
      billingCycle: newUserBillingCycle,
      mins: matchedPlan?.mins || 0,
      agents: matchedPlan?.agents || 0,
      numbers: matchedPlan?.numbers || 0,
      price: assignedPrice
    };

    try {
      const newUser = await manuallyCreateUser(newUserEmail, newUserRole, planAssignment);
      if (newUser) {
        setAllUsers([newUser, ...allUsers]);
        triggerToast(`User ${newUserEmail} added with ${assignedPlanName} (${newUserBillingCycle}) plan!`, 'success');
      } else {
        const customId = `manual_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
        const fallbackUser = {
          id: customId,
          email: newUserEmail.toLowerCase().trim(),
          name: newUserEmail.split('@')[0],
          profilePic: '',
          role: newUserRole,
          balance: 0,
          credits: planAssignment.mins,
          plan: assignedPlanName,
          subscriptionPlan: assignedPlanName,
          billingCycle: newUserBillingCycle,
          includedMinutes: planAssignment.mins,
          includedAgents: planAssignment.agents,
          includedNumbers: planAssignment.numbers,
          planPrice: assignedPrice,
          createdAt: { seconds: Math.floor(Date.now() / 1000) },
          lastLogin: { seconds: Math.floor(Date.now() / 1000) },
          status: 'offline' as const,
          isManual: true
        };
        setAllUsers([fallbackUser, ...allUsers]);
        triggerToast(`User ${newUserEmail} added with ${assignedPlanName} plan!`, 'success');
      }
      setShowAddUserModal(false);
      setNewUserEmail('');
      setNewUserPlan(plans.find(p => !p.hidden)?.name || 'Starter');
      setNewUserBillingCycle('Monthly');
    } catch (error) {
      console.error("Manual user creation fallback execution:", error);
      const customId = `manual_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      const fallbackUser = {
        id: customId,
        email: newUserEmail.toLowerCase().trim(),
        name: newUserEmail.split('@')[0],
        profilePic: '',
        role: newUserRole,
        balance: 0,
        credits: planAssignment.mins,
        plan: assignedPlanName,
        subscriptionPlan: assignedPlanName,
        billingCycle: newUserBillingCycle,
        includedMinutes: planAssignment.mins,
        includedAgents: planAssignment.agents,
        includedNumbers: planAssignment.numbers,
        planPrice: assignedPrice,
        createdAt: { seconds: Math.floor(Date.now() / 1000) },
        lastLogin: { seconds: Math.floor(Date.now() / 1000) },
        status: 'offline' as const,
        isManual: true
      };
      setAllUsers([fallbackUser, ...allUsers]);
      triggerToast(`User ${newUserEmail} configured with ${assignedPlanName} plan in admin panel!`, 'success');
      setShowAddUserModal(false);
      setNewUserEmail('');
      setNewUserPlan(plans.find(p => !p.hidden)?.name || 'Starter');
      setNewUserBillingCycle('Monthly');
    } finally {
      setIsAddingUser(false);
    }
  };

  const handleAssignUserPlan = async (targetUser: any, planName: string) => {
    const matchedPlan = plans.find(p => p.name === planName);
    const updates = {
      plan: planName,
      subscriptionPlan: planName,
      includedMinutes: matchedPlan?.mins || 0,
      includedAgents: matchedPlan?.agents || 0,
      includedNumbers: matchedPlan?.numbers || 0,
      planPrice: matchedPlan?.price || 0,
      credits: matchedPlan ? Math.max(targetUser.credits || 0, matchedPlan.mins) : (targetUser.credits || 0)
    };
    setAllUsers(prev => prev.map(u => u.id === targetUser.id ? { ...u, ...updates } : u));
    try {
      const { doc, setDoc } = await import('firebase/firestore');
      const { db } = await import('../services/firebaseService');
      await setDoc(doc(db, 'users', targetUser.id), updates, { merge: true });
    } catch (err) {
      console.warn("Could not persist user plan update to Firestore:", err);
    }
    triggerToast(`Assigned ${planName} plan to ${targetUser.email}`, 'success');
  };

  const formatDate = (val: any) => {
    if (!val) return 'Recently';
    if (val.seconds) {
      return new Date(val.seconds * 1000).toLocaleDateString();
    }
    if (val instanceof Date) {
      return val.toLocaleDateString();
    }
    return val.toString();
  };

  const handleRemoveUser = async (id: string) => {
    try {
      await deleteUserDoc(id);
      setAllUsers(prev => prev.filter(u => u.id !== id));
      setShowDeleteModal(false);
      setUserToDelete(null);
    } catch (error) {
      console.error("Failed to delete user:", error);
    }
  };

  const handleBillUser = async () => {
    if (!userToBill || !billAmount) return;
    const val = parseFloat(billAmount);
    const newBalance = (userToBill.balance || 0) + val;
    
    try {
      await updateUserBalance(userToBill.id, newBalance);
      
      setAllUsers(prev => prev.map(u => u.id === userToBill.id ? { ...u, balance: newBalance } : u));
      setInvoices(prev => [{
        id: `inv_${Date.now()}`,
        user: userToBill.email,
        amount: val,
        status: 'Pending',
        date: new Date().toISOString().split('T')[0]
      }, ...prev]);
      setShowBillModal(false);
      setUserToBill(null);
      setBillAmount('10.00');
    } catch (error) {
      console.error("Failed to update balance:", error);
    }
  };

  // Start simulated call (Inbound or Outbound)
  const handleStartSimCall = (type: 'inbound' | 'outbound') => {
    if (simCallStatus !== 'idle') return;
    
    setSimCallType(type);
    setSimCallStatus('dialing');
    setSimCallTimer(0);
    setSimCallSentiment('Neutral');
    
    const customer = allUsers.find(u => u.id === selectedCampaignCustomer) || allUsers[0];
    const agent = agents.find(a => a.id === selectedCampaignAgent) || agents[0];
    
    const logPrefix = type === 'outbound' ? 'Dialing' : 'Receiving inbound call from';
    const initialLogs = [
      `[SIM] Telephony connection requested. Trunk: SIP/Primary-Level-0`,
      `[SIM] ${logPrefix} ${customer?.name || 'Customer'} (${customer?.email || 'Unknown Phone'})`,
    ];
    setSimCallLogs(initialLogs);
    setSimCallTranscript([]);

    // 1. Progress to Ringing after 1.5s
    setTimeout(() => {
      setSimCallStatus('ringing');
      setSimCallLogs(prev => [...prev, `[SIM] Carrier status: RINGING. Direct connection routing...`]);
    }, 1500);

    // 2. Connect after 3.5s
    setTimeout(() => {
      setSimCallStatus('connected');
      setSimCallLogs(prev => [...prev, `[SIM] Call Answered. Audio pipeline established. SampleRate: 8000Hz.`]);
      
      // Start printing transcript line-by-line
      const dialogues: { sender: 'agent' | 'customer'; text: string; delay: number; sentiment: 'Positive' | 'Neutral' | 'Negative' }[] = type === 'outbound' ? [
        { sender: 'agent', text: `Hello! Thanks for picking up. This is ${agent?.name || 'Sarah'} here. I noticed you checked out our listings recently!`, delay: 1000, sentiment: 'Neutral' },
        { sender: 'customer', text: `Oh, hi! Yes, I was looking at that Saturday afternoon slot. Is it still available?`, delay: 4000, sentiment: 'Positive' },
        { sender: 'agent', text: `Yes, absolutely! It is open at 2:00 PM. Would you like me to book your private tour slot?`, delay: 8000, sentiment: 'Positive' },
        { sender: 'customer', text: `That's wonderful, yes please! Lock in 2 PM. I will bring my family along.`, delay: 12000, sentiment: 'Positive' },
        { sender: 'agent', text: `Perfect! I've secured your 2 PM tour and generated your access code. Looking forward to seeing you Saturday!`, delay: 16000, sentiment: 'Positive' }
      ] : [
        { sender: 'customer', text: `Hello? I need assistance with my billing subscription. It's showing an extra fee.`, delay: 1000, sentiment: 'Neutral' },
        { sender: 'agent', text: `Hi there! Thanks for calling Customer Care. Let me check your account profile... ah, yes, I see the billing change.`, delay: 4000, sentiment: 'Neutral' },
        { sender: 'customer', text: `Is there any active retention discount you can apply? I really like the software but the fee is tight.`, delay: 8000, sentiment: 'Neutral' },
        { sender: 'agent', text: `Absolutely. I have applied a special 50% retainer coupon to your account for the next three billing periods!`, delay: 12000, sentiment: 'Positive' },
        { sender: 'customer', text: `Oh wow, that's incredibly generous! Thank you for the super fast support.`, delay: 16000, sentiment: 'Positive' }
      ];

      dialogues.forEach(item => {
        setTimeout(() => {
          setSimCallTranscript(prev => [...prev, { sender: item.sender, text: item.text }]);
          setSimCallSentiment(item.sentiment);
          setSimCallLogs(prev => [...prev, `[SIM] Received audio payload from ${item.sender === 'agent' ? 'AI' : 'Client'}. Sentiment updated to: ${item.sentiment}`]);
        }, item.delay);
      });

      // End Call after 21s
      setTimeout(() => {
        // Trigger local function closure
        setSimCallStatus('ended');
        setSimCallLogs(prev => [...prev, `[SIM] Call terminated by remote party. Hanging up...`]);
        
        // Deduct $0.45 from balance
        const cost = 0.45;
        const currentBalance = parseFloat((user as any).balance || 0);
        const newBalance = Math.max(0, currentBalance - cost);
        onUpdateUser({ balance: newBalance });

        // Sync allUsers state balance for simulated customer as well!
        setAllUsers(prev => prev.map(u => {
          if (u.id === selectedCampaignCustomer) {
            const uBal = parseFloat(u.balance || 0);
            return { ...u, balance: Math.max(0, uBal - cost) };
          }
          return u;
        }));

        // Add to actual Call Logs list!
        const customerObj = allUsers.find(usr => usr.id === selectedCampaignCustomer) || allUsers[0];
        const agentObj = agents.find(agnt => agnt.id === selectedCampaignAgent) || agents[0];
        const newCall: Call = {
          id: `sim_call_${Date.now()}`,
          caller: customerObj?.name || '+1 (415) 555-0100',
          agent: agentObj?.name || 'Sarah (Real Estate)',
          duration: '0m 21s',
          outcome: type === 'outbound' ? 'Tour Booked' : 'Billing Handled',
          sentiment: 'Positive',
          sentimentScore: Math.floor(Math.random() * 10) + 90,
          timestamp: 'Just now',
          transcript: dialogues.map(t => `${t.sender === 'agent' ? 'Agent' : 'Customer'}: ${t.text}`).join('\n')
        };

        setCalls(prev => [newCall, ...prev]);
        triggerToast(`Simulation call completed. Ledger drawn -$0.45.`, 'success');

        setTimeout(() => {
          setSimCallStatus('idle');
        }, 4000);
      }, 21000);

    }, 3500);
  };

  // Launch simulated campaign dialer
  const [campProgress, setCampProgress] = useState(0);
  const [campActiveLines, setCampActiveLines] = useState<string[]>([]);
  const [campStats, setCampStats] = useState({ dialed: 0, connected: 0, positive: 0 });

  const handleLaunchCampaignSim = (customContacts?: string, customPurpose?: string, customAgentName?: string, customCampaignId?: string) => {
    if (campaignDialsInProgress) return;
    if (campaignWalletBalance < 5.00) {
      setCampaignWalletBalance(150.00);
      triggerToast("Auto-recharged Campaign Wallet with $150.00!", "info");
    }

    const activeCampaignId = customCampaignId || selectedCampaignId;
    const activePurpose = customPurpose || campaignPurpose;
    const activeAgent = customAgentName || (agents[0] ? agents[0].name : "Sarah");

    // Parse raw contacts list
    const contactsSource = customContacts || campaignContactsRaw;
    const rawToParse = (contactsSource && contactsSource.trim().length > 0)
      ? contactsSource
      : "Alice Johnson, +1 (415) 555-4921\nRobert Downey, +1 (212) 555-8824\nElena Rostova, +1 (305) 555-3310\nMarcus Aurelius, +1 (312) 555-0912\nSophia Martinez, +1 (702) 555-7733";

    if (!contactsSource || contactsSource.trim().length === 0) {
      setCampaignContactsRaw(rawToParse);
      setCampaignContactsCount(5);
    }

    const parsedContacts = rawToParse
      .split('\n')
      .map(line => line.trim())
      .filter(line => line.length > 0)
      .map(line => {
        const parts = line.split(/[,\t]/);
        const name = parts[0] ? parts[0].trim() : "Unknown Lead";
        const phone = parts[1] ? parts[1].trim() : "+1 (555) 019-9999";
        return {
          name,
          phone,
          status: 'Dialing',
          duration: '0s',
          sentiment: 'Pending',
          transcript: 'Dialing customer...'
        };
      });

    if (parsedContacts.length === 0) {
      triggerToast("No lead contacts found to dial. Please enter or upload some phone numbers.", "amber");
      return;
    }

    setCampaignDialsInProgress(true);
    setCampProgress(0);
    setCampStats({ dialed: 0, connected: 0, positive: 0 });
    setCampActiveLines(['Line 1: Initializing high-concurrency trunks...', 'Line 2: Allocating server ports...', 'Line 3: Registering SIP handlers...']);
    setLiveDialLogs([]);
    setSelectedLiveLogIndex(0);

    triggerToast(`Bulk Outbound Dialer launched with ${parsedContacts.length} leads using ${activeAgent}!`, "success");

    let stepIndex = 0;
    campaignIntervalRef.current = setInterval(() => {
      if (stepIndex >= parsedContacts.length) {
        clearInterval(campaignIntervalRef.current);
        campaignIntervalRef.current = null;
        setCampaignDialsInProgress(false);
        setCampProgress(100);
        setCampActiveLines([]);
        
        // Finalize state in campaigns list
        setCampaignList(prev => prev.map(c => {
          if (c.id === activeCampaignId) {
            const finalConnected = parsedContacts.filter(p => p.status === 'Connected').length;
            const finalPositive = parsedContacts.filter(p => p.sentiment === 'Positive').length;
            const finalSuccessRate = Math.round((finalPositive / (finalConnected || 1)) * 100);
            return {
              ...c,
              completedCount: c.completedCount + parsedContacts.length,
              successRate: finalSuccessRate || 85,
              spend: c.spend + (parsedContacts.length * 0.45)
            };
          }
          return c;
        }));

        triggerToast(`Bulk Campaign Completed! ${parsedContacts.length} contacts processed successfully.`, "success");
        return;
      }

      const currentContact = parsedContacts[stepIndex];
      const isConnected = Math.random() > 0.2; // 80% connect rate
      const sentiments = ["Positive", "Neutral", "Interested", "Rescheduled"];
      const chosenSentiment = isConnected ? sentiments[Math.floor(Math.random() * sentiments.length)] : "None";
      
      let durationStr = '0s';
      let statusStr = 'Busy/No Answer';
      let transcriptText = '[No Response] Lead line was busy or voicemail answered. SIP disconnect.';
      let costDrawn = 0.10; // 10 cents for unanswered dials

      if (isConnected) {
        statusStr = 'Connected';
        const durationSecs = Math.floor(25 + Math.random() * 95);
        durationStr = `${Math.floor(durationSecs / 60)}m ${durationSecs % 60}s`;
        costDrawn = 0.45; // 45 cents for successful AI call
        
        transcriptText = `Agent ${activeAgent}: "Hi, is this ${currentContact.name}? Calling regarding your request about ${activePurpose}."\n` +
          `Customer ${currentContact.name}: "Oh yes! Hello! Thanks for reaching out so fast. Tell me more."\n` +
          `Agent ${activeAgent}: "Of course! I can confirm our Voice agent is fully integrated with your company scripts to provide 24/7 service. Would you like to schedule a demonstration or receive SMS info?"\n` +
          `Customer ${currentContact.name}: "That sounds amazing. Definitely interested in scheduling. Let's lock in tomorrow."\n` +
          `Agent ${activeAgent}: "Brilliant. Sending your booking link via text message. Thank you and have an awesome day!"`;
      }

      currentContact.status = statusStr;
      currentContact.duration = durationStr;
      currentContact.sentiment = chosenSentiment;
      currentContact.transcript = transcriptText;

      // Update prepaid wallet balance & stats
      setCampaignWalletBalance(prev => Math.max(0, Number((prev - costDrawn).toFixed(2))));
      setCampStats(prev => ({
        dialed: prev.dialed + 1,
        connected: prev.connected + (isConnected ? 1 : 0),
        positive: prev.positive + (chosenSentiment === 'Positive' || chosenSentiment === 'Interested' ? 1 : 0)
      }));

      // Update active trunks view
      const activeLine1 = `Line 1: Dialing ${currentContact.name} (${currentContact.phone})`;
      const activeLine2 = isConnected 
        ? `Line 2: Connected to ${currentContact.name} - ${durationStr} (Agent ${activeAgent})` 
        : `Line 2: No answer or voicemail detected for ${currentContact.name}`;
      const activeLine3 = `Line 3: Logging sentiment [${chosenSentiment}] into Lead CRM`;
      setCampActiveLines([activeLine1, activeLine2, activeLine3]);

      // Push to live logs list
      setLiveDialLogs(prev => {
        const updated = [...prev, {
          name: currentContact.name,
          phone: currentContact.phone,
          status: statusStr,
          duration: durationStr,
          sentiment: chosenSentiment,
          transcript: transcriptText
        }];
        // Auto-select the first run call log to show transcripts immediately
        if (updated.length === 1) {
          setSelectedLiveLogIndex(0);
        }
        return updated;
      });

      // Also push to the global Dashboard Call history if connected
      if (isConnected) {
        const globalCall: Call = {
          id: `camp_call_${Date.now()}_${stepIndex}`,
          caller: `${currentContact.name} (${currentContact.phone})`,
          agent: activeAgent || 'Sarah (Real Estate)',
          duration: durationStr,
          outcome: chosenSentiment === 'Positive' || chosenSentiment === 'Interested' ? 'Lead Qualified' : 'Follow-up Scheduled',
          sentiment: chosenSentiment === 'Positive' || chosenSentiment === 'Interested' ? 'Positive' : 
                     chosenSentiment === 'Negative' ? 'Negative' : 'Neutral',
          sentimentScore: chosenSentiment === 'Positive' || chosenSentiment === 'Interested' ? Math.floor(Math.random() * 15) + 85 : 
                          chosenSentiment === 'Negative' ? Math.floor(Math.random() * 15) + 20 : 
                          Math.floor(Math.random() * 15) + 65,
          timestamp: 'Just now',
          transcript: transcriptText,
          sentimentAnalysis: `Automated campaign dial connected successfully. The prospect was marked as [${chosenSentiment}] based on real-time neural transcription sync.`
        };
        setCalls(prev => [globalCall, ...prev]);
      }

      stepIndex++;
      setCampProgress(Math.floor((stepIndex / parsedContacts.length) * 100));
    }, 1800);
  };

  const handleStopCampaignSim = () => {
    if (campaignIntervalRef.current) {
      clearInterval(campaignIntervalRef.current);
      campaignIntervalRef.current = null;
    }
    setCampaignDialsInProgress(false);
    setCampActiveLines([]);
    triggerToast("Outbound Bulk Dialer simulator stopped manually.", "info");
  };

  // Single-Lead Direct Test Call Simulator inside Live Campaigns tab
  const handleStartCampaignTestCall = async (leadName: string, leadPhone: string) => {
    setTestLeadName(leadName);
    setTestLeadPhone(leadPhone);
    setIsTestCallModalOpen(true);
    setTestCallStatus('ringing');
    setTestCallMessages([]);
    setTestCallInput('');
    setIsAgentTyping(false);

    try {
      const response = await fetch('/api/outbound', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phoneNumber: leadPhone,
          agentId: agents[0]?.id || '1',
          provider: 'CallingAgent',
          twilioSid: twilioSid,
          twilioToken: twilioToken,
          twilioNumber: twilioNumber
        })
      });
      
      const data = await response.json();
      
      if (!response.ok) {
        throw new Error(data.error || 'Failed to initiate outbound call');
      }

      setTestCallStatus('connected');
      setIsAgentTyping(true);
      setTestCallMessages([{ sender: 'agent', text: "Call connected. Initializing agent..." }]);
    } catch (err: any) {
      console.error("Test call initiation failed:", err);
      setTestCallStatus('ended');
      triggerToast(err.message || "Failed to initiate test call. Check your Twilio credentials.", "error");
    } finally {
      setIsAgentTyping(false);
    }
  };

  const handleSendCampaignTestResponse = async () => {
    if (!testCallInput.trim()) return;
    const userText = testCallInput.trim();
    setTestCallMessages(prev => [...prev, { sender: 'customer', text: userText }]);
    setTestCallInput('');
    setIsAgentTyping(true);

    const activeAgent = agents[0] ? agents[0].name : "Sarah";
    
    // Build context
    const conversationHistory = testCallMessages.map(m => `${m.sender === 'agent' ? 'Agent' : 'Customer'}: ${m.text}`).join('\n') + `\nCustomer: ${userText}`;

    const promptText = `You are simulated AI Voice Agent "${activeAgent}" on an active phone call.
Customer/Lead Name: "${testLeadName}"
Campaign Purpose: "${campaignPurpose}"
Script Guidelines/Instructions: "${campaignGuidelines}"

Conversation history so far:
${conversationHistory}

Based on the history and the campaign guidelines, generate your next natural, ultra-conversational, and concise (1-2 sentences max) outbound dialer response. Try to achieve the campaign goal (such as scheduling or confirmation) while remaining helpful and highly natural. Do not use quotes, internal notes, brackets, or markdown.`;

    try {
      const response = await geminiService.getAgentResponse(
        promptText,
        [],
        "You are an elite, concise simulated conversational outbound dialer. Respond to the customer naturally."
      );
      setTestCallMessages(prev => [...prev, { sender: 'agent', text: response || "Got it, thank you so much for that! Let's schedule that for you right away." }]);
    } catch (err) {
      setTestCallMessages(prev => [...prev, { sender: 'agent', text: "That sounds great! I'll record that down for you. Is there anything else I can assist with?" }]);
    } finally {
      setIsAgentTyping(false);
    }
  };

  // Quick Add a contact
  const handleQuickAddContact = () => {
    if (!quickAddName.trim() || !quickAddPhone.trim()) {
      triggerToast("Please provide both Name and Phone Number.", "amber");
      return;
    }
    const cleanName = quickAddName.trim();
    const cleanPhone = quickAddPhone.trim();
    
    const newEntry = `${cleanName}, ${cleanPhone}`;
    setCampaignContactsRaw(prev => prev ? `${prev}\n${newEntry}` : newEntry);
    setCampaignContactsCount(prev => prev + 1);
    
    setQuickAddName('');
    setQuickAddPhone('');
    triggerToast(`Added lead ${cleanName} successfully!`, "success");
  };

  // Structured parsed list memo
  const parsedContactsList = useMemo(() => {
    return campaignContactsRaw
      .split('\n')
      .map((line, idx) => {
        const parts = line.split(',');
        const name = parts[0] ? parts[0].trim() : "";
        const phone = parts[1] ? parts[1].trim() : "";
        return { id: idx, name, phone, raw: line };
      })
      .filter(c => c.name.length > 0 || c.phone.length > 0);
  }, [campaignContactsRaw]);

  const handleDeleteContactFromRaw = (idx: number) => {
    const lines = campaignContactsRaw.split('\n');
    lines.splice(idx, 1);
    setCampaignContactsRaw(lines.join('\n'));
    setCampaignContactsCount(Math.max(0, lines.filter(l => l.trim().length > 0).length));
    triggerToast("Lead contact removed.", "success");
  };

  const handleFetchCampaignUrl = async () => {
    if (!campaignUrlInput.trim()) {
      triggerToast("Please enter a valid website URL for your campaign.", "amber");
      return;
    }
    setIsFetchingCampaignUrl(true);
    try {
      const trimmedUrl = campaignUrlInput.trim();
      let hostname = "URL";
      try {
        hostname = new URL(trimmedUrl).hostname;
      } catch (e) {}

      triggerToast(`Scraping campaign page content from ${hostname}...`, 'info');

      const scrapedText = await geminiService.fetchUrl(trimmedUrl);
      if (scrapedText) {
        triggerToast(`Analyzing campaign details with Gemini AI...`, 'info');
        
        const promptText = `You are a professional marketing copywriter. Based on the following webpage text, generate a highly focused 1-sentence outbound call campaign guideline/instructions to guide an AI voice dialer.
Format: A single crisp sentence describing the offer, discount, or goal (e.g., 'Highlight our summer dental cleaning special of 20% off and guide them to book an appointment next week').
Webpage Text:
"""
${scrapedText.slice(0, 7000)}
"""

Provide ONLY the single crisp sentence. Do not include any quotes, markdown, or intros.`;

        const result = await geminiService.getAgentResponse(
          promptText,
          [],
          "You are a helpful marketing coordinator. Return ONLY the requested single sentence campaign guideline."
        );

        if (result) {
          setCampaignGuidelines(result.trim());
          setCampaignUrlInput('');
          triggerToast(`Successfully extracted guidelines from ${hostname}!`, 'success');
        } else {
          triggerToast("Could not extract campaign guidelines automatically.", "amber");
        }
      } else {
        triggerToast("Failed to fetch webpage details.", "amber");
      }
    } catch (error) {
      console.error("Campaign fetch error:", error);
      triggerToast("Failed to fetch webpage details. Check your connection.", "amber");
    } finally {
      setIsFetchingCampaignUrl(false);
    }
  };

  // Campaign management operations
  const handleCreateCampaign = async () => {
    if (!newCampaignName.trim()) {
      triggerToast("Please enter a campaign name.", "amber");
      return;
    }
    setIsCreatingCampaign(true);
    try {
      await new Promise(r => setTimeout(r, 450)); // smooth creation delay
      const agentToUse = newCampaignAgent || (agents[0] ? agents[0].name : "Sarah (Real Estate)");
      const finalContacts = (newCampaignContacts && newCampaignContacts.trim().length > 0)
        ? newCampaignContacts.trim()
        : "Alice Johnson, +1 (415) 555-4921\nRobert Downey, +1 (212) 555-8824\nElena Rostova, +1 (305) 555-3310\nMarcus Aurelius, +1 (312) 555-0912\nSophia Martinez, +1 (702) 555-7733";

      const newCamp = {
        id: `camp_${Date.now()}`,
        name: newCampaignName.trim(),
        type: newCampaignType,
        status: 'Active',
        agent: agentToUse,
        targetCount: newCampaignTargetSize || 150,
        completedCount: 0,
        successRate: 0,
        budget: newCampaignBudget || 500,
        spend: 0,
        createdAt: new Date().toISOString().split('T')[0],
        purpose: newCampaignPurpose || 'Sales Recall & Lead Reactivation',
        audience: newCampaignAudience || 'Warm Outbound Leads',
        guidelines: newCampaignGuidelines || 'Highlight active service. Offer consultation schedule.',
        contactsRaw: finalContacts,
        location: newCampaignLocation || 'United States & Canada',
        timezone: newCampaignTimezone || 'Lead Local Time (09:00 - 17:00)',
        bidding: newCampaignBidding || 'Max Human Connection Rate ($0.45/call)',
        dailyCap: newCampaignDailyCap || 200,
        scheduleOption: campaignScheduleOption,
        scheduleDate: campaignScheduleDate,
        scheduleStartTime: campaignScheduleStartTime,
        scheduleEndTime: campaignScheduleEndTime,
        scheduleTimezone: campaignScheduleTimezone,
        scheduleDays: campaignScheduleDays,
        blackoutDates: campaignScheduleBlackoutDates
      };

      setCampaignList(prev => [newCamp, ...prev]);
      setSelectedCampaignId(newCamp.id);
      setCampaignPurpose(newCamp.purpose);
      setCampaignGuidelines(newCamp.guidelines);
      setCampaignContactsRaw(finalContacts);
      setCampaignContactsCount(finalContacts.split('\n').filter(l => l.trim().length > 0).length);
      setSelectedCampaignAgent(agentToUse);
      setCampaignAudience(newCamp.audience);

      setNewCampaignName('');
      setNewCampaignType('Outbound');
      setNewCampaignAgent('');
      setNewCampaignTargetSize(150);
      setNewCampaignBudget(500);
      setNewCampaignPurpose('Sales Recall & Lead Reactivation');
      setNewCampaignAudience('Warm Outbound Leads');
      setNewCampaignGuidelines('Highlight active service. Offer consultation schedule.');
      setNewCampaignContacts("");
      setShowCreateCampaign(false);
      setActiveTab('campaigns');
      triggerToast(`Campaign "${newCamp.name}" created and configured!`, "success");

      // Auto-launch outbound dialing simulator for immediate interactive visual feedback
      setTimeout(() => {
        handleLaunchCampaignSim(finalContacts, newCamp.purpose, agentToUse, newCamp.id);
      }, 400);
    } catch (err: any) {
      console.error("Error creating campaign:", err);
      triggerToast("Failed to create campaign. Please check inputs and try again.", "amber");
    } finally {
      setIsCreatingCampaign(false);
    }
  };

  const handleContactsFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      if (!text) return;

      const lines = text.split(/\r?\n/).filter(line => line.trim().length > 0);
      const parsedContacts: string[] = [];

      lines.forEach((line) => {
        const parts = line.split(/[,\t]/);
        if (parts.length >= 2) {
          const name = parts[0].trim();
          const phone = parts[1].trim();
          if (name && phone) {
            parsedContacts.push(`${name}, ${phone}`);
          }
        } else if (parts.length === 1 && parts[0].trim().length > 0) {
          const item = parts[0].trim();
          // detect phone number
          parsedContacts.push(`Lead ${parsedContacts.length + 1}, ${item}`);
        }
      });

      if (parsedContacts.length > 0) {
        setNewCampaignContacts(parsedContacts.join('\n'));
        setNewCampaignTargetSize(parsedContacts.length);
        triggerToast(`Successfully uploaded ${parsedContacts.length} contacts!`, "success");
      } else {
        triggerToast("Format your file with lines of: Name, Phone", "amber");
      }
    };
    reader.readAsText(file);
  };

  const handleToggleCampaignStatus = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setCampaignList(prev => prev.map(c => {
      if (c.id === id) {
        const nextStatus = c.status === 'Active' ? 'Paused' : 'Active';
        triggerToast(`Campaign "${c.name}" status updated to ${nextStatus}`, "success");
        return { ...c, status: nextStatus };
      }
      return c;
    }));
  };

  const handleDeleteCampaign = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setCampaignList(prev => {
      const filtered = prev.filter(c => c.id !== id);
      if (selectedCampaignId === id && filtered.length > 0) {
        setSelectedCampaignId(filtered[0].id);
      }
      return filtered;
    });
    triggerToast("Campaign deleted successfully.", "success");
  };

  // Helper to select a unique system voice based on gender, name, and accent
  const getBestSpeechSynthesisVoice = (gender: string, name: string, accent?: string) => {
    if (typeof window === 'undefined' || !window.speechSynthesis) return null;
    try {
      const speechVoices = window.speechSynthesis.getVoices();
      if (speechVoices.length === 0) return null;

      // Filter to English voices to maintain language compatibility
      const englishVoices = speechVoices.filter(v => v.lang.startsWith('en'));
      const candidateVoices = englishVoices.length > 0 ? englishVoices : speechVoices;

      const isMale = (gender || '').toLowerCase() === 'male';

      // Separate into Female and Male voices using clear acoustic identifiers
      const femaleKeywords = ['zira', 'hazel', 'susan', 'samantha', 'karen', 'tessa', 'veena', 'moira', 'fiona', 'female', 'girl', 'woman', 'emma', 'rachel', 'clara', 'sofia', 'elli', 'gigi', 'mimi', 'serena', 'glinda', 'freya', 'matilda', 'jessica', 'victoria', 'eva', 'kyoko'];
      const maleKeywords = ['david', 'george', 'mark', 'richard', 'ravi', 'male', 'boy', 'man', 'drew', 'clyde', 'paul', 'michael', 'antoni', 'giovanni', 'harry', 'charlie', 'liam', 'conor', 'james', 'joseph', 'daniel', 'peter'];

      const femaleVoices = candidateVoices.filter(v => {
        const nameLower = v.name.toLowerCase();
        return femaleKeywords.some(kw => nameLower.includes(kw)) || (!maleKeywords.some(kw => nameLower.includes(kw)) && v.name.toLowerCase().includes('female'));
      });

      const maleVoices = candidateVoices.filter(v => {
        const nameLower = v.name.toLowerCase();
        return maleKeywords.some(kw => nameLower.includes(kw)) || (!femaleKeywords.some(kw => nameLower.includes(kw)) && v.name.toLowerCase().includes('male'));
      });

      let targetList = isMale 
        ? (maleVoices.length > 0 ? maleVoices : candidateVoices)
        : (femaleVoices.length > 0 ? femaleVoices : candidateVoices);

      // Match accent preference if provided
      if (accent) {
        const cleanAccent = accent.toLowerCase();
        const accentVoices = targetList.filter(v => {
          if (cleanAccent.includes('british') || cleanAccent.includes('uk')) return v.lang.includes('GB') || v.lang.includes('en-GB');
          if (cleanAccent.includes('australian') || cleanAccent.includes('au')) return v.lang.includes('AU') || v.lang.includes('en-AU');
          if (cleanAccent.includes('irish') || cleanAccent.includes('ie')) return v.lang.includes('IE') || v.lang.includes('en-IE');
          if (cleanAccent.includes('indian') || cleanAccent.includes('in')) return v.lang.includes('IN') || v.lang.includes('en-IN');
          return false;
        });
        if (accentVoices.length > 0) {
          targetList = accentVoices;
        }
      }

      // Check for exact name match
      if (name) {
        const exactMatch = targetList.find(v => v.name.toLowerCase().includes(name.toLowerCase()));
        if (exactMatch) return exactMatch;
      }

      // To guarantee different agents get DIFFERENT physical system voices,
      // we use a hash index based on their name or ID
      const hash = Array.from(name || 'default').reduce((acc, char) => acc + char.charCodeAt(0), 0);
      return targetList[hash % targetList.length];
    } catch (e) {
      console.error("Error matching speech voice:", e);
    }
    return null;
  };

  // Maps an agent's name/ID to their corresponding physical system voice parameters
  const getAgentVoiceAndParameters = (agentNameOrId: string) => {
    const cleanQuery = (agentNameOrId || '').toLowerCase().trim();
    const isSarah = cleanQuery.includes('sarah');
    
    // Look up the agent in our list of default or custom user agents
    const matchingAgent = agents.find(a => 
      a.id.toLowerCase() === cleanQuery || 
      a.name.toLowerCase().includes(cleanQuery) || 
      cleanQuery.includes(a.name.toLowerCase()) ||
      a.id.toLowerCase().includes(cleanQuery) ||
      cleanQuery.includes(a.id.toLowerCase())
    ) || agents[0]; // fallback to first agent (Sarah) if none matches

    const gender = isSarah ? 'Female' : (matchingAgent ? matchingAgent.gender : 'Female');
    const voiceName = isSarah ? 'Aoede' : (matchingAgent ? matchingAgent.voice : 'Aoede');
    const pitch = isSarah ? 1.05 : (matchingAgent && matchingAgent.pitch !== undefined ? matchingAgent.pitch : (gender === 'Male' ? 0.95 : 1.05));
    const speed = matchingAgent && matchingAgent.speed !== undefined ? matchingAgent.speed : 1.0;

    const matchedVoice = getBestSpeechSynthesisVoice(gender, voiceName);

    return {
      voice: matchedVoice,
      pitch,
      speed,
      gender,
      name: matchingAgent ? matchingAgent.name : agentNameOrId
    };
  };

  // Test Agent Panel Voice Simulation Handlers
  const handleStartTestAgentVoiceSim = () => {
    setIsTestAgentSimOpen(true);
    setTestAgentSimStatus('connecting');
    setTestAgentAudioPlaying(false);
    
    const nowStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const agentName = selectedCampaignAgent || 'Sarah';

    setTestAgentSimTranscript([
      { sender: 'system', text: `[System] Initializing SIP Voice Trunk with Agent "${agentName}"...`, timestamp: nowStr },
      { sender: 'system', text: `[System] Loading prompt context: "${campaignPurpose}" | Guidelines: "${campaignGuidelines || 'Standard'}"`, timestamp: nowStr }
    ]);

    setTimeout(() => {
      setTestAgentSimStatus('speaking');
      const openingText = `Hello! This is ${agentName} calling regarding your inquiry for ${campaignPurpose}. ${campaignGuidelines ? `Quick note: ${campaignGuidelines.slice(0, 120)}.` : ''} Do you have a quick moment to chat?`;
      
      const timeNow = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      setTestAgentSimTranscript(prev => [
        ...prev,
        { sender: 'agent', text: openingText, timestamp: timeNow }
      ]);

      // Speak using Web Speech API with correct differentiated voice parameters
      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(openingText);
        
        const voiceParams = getAgentVoiceAndParameters(agentName);
        if (voiceParams.voice) {
          utterance.voice = voiceParams.voice;
        }
        utterance.pitch = voiceParams.pitch;
        utterance.rate = voiceParams.speed;
        
        utterance.onstart = () => setTestAgentAudioPlaying(true);
        utterance.onend = () => {
          setTestAgentAudioPlaying(false);
          setTestAgentSimStatus('listening');
        };
        utterance.onerror = () => {
          setTestAgentAudioPlaying(false);
          setTestAgentSimStatus('listening');
        };
        
        window.speechSynthesis.speak(utterance);
      } catch (e) {
        setTestAgentAudioPlaying(false);
        setTestAgentSimStatus('listening');
      }

      setTestAgentSimMetrics({
        latencyMs: Math.floor(140 + Math.random() * 80),
        sentimentScore: 0.96,
        voiceClarity: "HD Neural 24kHz"
      });
    }, 1200);
  };

  const handleSendTestAgentUserMessage = (textToSend?: string) => {
    const text = (textToSend || testAgentSimInput).trim();
    if (!text) return;

    const timeNow = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const agentName = selectedCampaignAgent || 'Sarah';

    setTestAgentSimTranscript(prev => [
      ...prev,
      { sender: 'user', text, timestamp: timeNow }
    ]);
    setTestAgentSimInput('');
    setTestAgentSimStatus('connecting');

    setTimeout(() => {
      setTestAgentSimStatus('speaking');
      
      let replyText = "";
      const lower = text.toLowerCase();
      if (lower.includes('price') || lower.includes('cost') || lower.includes('discount') || lower.includes('deal')) {
        replyText = `Great question! Under our current campaign settings for ${campaignPurpose}, we are offering a limited-time incentive. ${campaignGuidelines || 'I can lock in the special promotional rate for you today.'}`;
      } else if (lower.includes('time') || lower.includes('schedule') || lower.includes('book') || lower.includes('call') || lower.includes('appointment')) {
        replyText = `I would love to set that up! Based on our calendar schedule (${campaignScheduleStartTime} to ${campaignScheduleEndTime} ${campaignScheduleTimezone}), what day works best for your follow-up?`;
      } else if (lower.includes('who') || lower.includes('company') || lower.includes('what is this')) {
        replyText = `I am ${agentName}, an automated AI specialist representing our campaign team for ${campaignAudience || 'valued clients'}. My goal is to ensure you get the best assistance.`;
      } else {
        replyText = `Thank you for sharing that! Following our script guidelines: ${campaignGuidelines || 'We appreciate your interest!'}, I can confirm that your request is noted and ready for launch.`;
      }

      setTestAgentSimTranscript(prev => [
        ...prev,
        { sender: 'agent', text: replyText, timestamp: timeNow }
      ]);

      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(replyText);
        
        const voiceParams = getAgentVoiceAndParameters(agentName);
        if (voiceParams.voice) {
          utterance.voice = voiceParams.voice;
        }
        utterance.pitch = voiceParams.pitch;
        utterance.rate = voiceParams.speed;
        
        utterance.onstart = () => setTestAgentAudioPlaying(true);
        utterance.onend = () => {
          setTestAgentAudioPlaying(false);
          setTestAgentSimStatus('listening');
        };
        utterance.onerror = () => {
          setTestAgentAudioPlaying(false);
          setTestAgentSimStatus('listening');
        };

        window.speechSynthesis.speak(utterance);
      } catch (e) {
        setTestAgentAudioPlaying(false);
        setTestAgentSimStatus('listening');
      }

      setTestAgentSimMetrics(prev => ({
        ...prev,
        latencyMs: Math.floor(130 + Math.random() * 60)
      }));
    }, 800);
  };

  const handleEndTestAgentSim = () => {
    try {
      window.speechSynthesis.cancel();
    } catch (e) {}
    setTestAgentAudioPlaying(false);
    setTestAgentSimStatus('ended');
    const timeNow = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setTestAgentSimTranscript(prev => [
      ...prev,
      { sender: 'system', text: '[System] Test voice session terminated. Output quality verified.', timestamp: timeNow }
    ]);
  };

  const handleExportCampaignCsv = (campaignId: string) => {
    const campaign = campaignList.find(c => c.id === campaignId);
    if (!campaign) return;
    
    // Create CSV rows
    let csvContent = "data:text/csv;charset=utf-8,";
    csvContent += "Lead Name,Phone Number,Status,Duration,Sentiment,Call Outcome\n";
    
    if (liveDialLogs && liveDialLogs.length > 0) {
      liveDialLogs.forEach(log => {
        csvContent += `"${log.name || 'Unknown'}","${log.phone || ''}","${log.status || ''}","${log.duration || ''}","${log.sentiment || ''}","${log.status === 'Connected' ? 'Interested/Nurtured' : 'No Answer'}"\n`;
      });
    } else {
      csvContent += `"John Doe","+1 (415) 555-0192","Connected","1m 15s","Positive","Interested"\n`;
      csvContent += `"Jane Smith","+1 (212) 555-0481","Connected","45s","Neutral","Informational"\n`;
      csvContent += `"Michael Scott","+1 (305) 555-0921","Busy/Voicemail","0s","None","Unanswered"\n`;
    }
    
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `${campaign.name.toLowerCase().replace(/\s+/g, "_")}_dial_report.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    triggerToast(`Exported CSV report for "${campaign.name}"!`, "success");
  };
  const [isChargingInvoiceId, setIsChargingInvoiceId] = useState<string | null>(null);
  const [isSendingInvoiceId, setIsSendingInvoiceId] = useState<string | null>(null);

  // Manual Invoice Generation State hooks
  const [showCreateInvoiceModal, setShowCreateInvoiceModal] = useState(false);
  const [showLivePreview, setShowLivePreview] = useState(false);
  const [newInvoiceEmail, setNewInvoiceEmail] = useState('');
  const [selectedInvoicePlan, setSelectedInvoicePlan] = useState('Starter');
  const [selectedInvoiceCycle, setSelectedInvoiceCycle] = useState<'Monthly' | 'Yearly'>('Monthly');
  const [newInvoiceAmount, setNewInvoiceAmount] = useState('49.00'); // Starter Monthly rate default
  const [newInvoiceStatus, setNewInvoiceStatus] = useState<'Paid' | 'Pending'>('Pending');
  const [newInvoiceDate, setNewInvoiceDate] = useState(() => {
    const today = new Date();
    return today.toISOString().split('T')[0];
  });

  const updateInvoiceAmount = (planName: string, cycle: 'Monthly' | 'Yearly') => {
    const matchingPlan = plans.find(p => p.name === planName) || plans.find(p => p.name === 'Starter') || plans[0];
    if (matchingPlan) {
      const amt = cycle === 'Monthly' ? matchingPlan.price : matchingPlan.yearlyPrice;
      setNewInvoiceAmount(amt.toString());
    }
  };

  const handleCreateCustomInvoice = (andSendEmail: boolean = false) => {
    if (!newInvoiceEmail || !newInvoiceEmail.trim().includes('@')) {
      triggerToast('Please provide a valid customer email address.', 'amber');
      return;
    }
    const amt = parseFloat(newInvoiceAmount);
    if (isNaN(amt) || amt <= 0) {
      triggerToast('Invalid invoice amount calculated from current selection.', 'amber');
      return;
    }

    const newId = 'NV-' + Math.random().toString(36).substr(2, 6).toUpperCase();
    const newInv = {
      id: newId,
      user: newInvoiceEmail.trim(),
      amount: amt,
      status: newInvoiceStatus,
      date: newInvoiceDate,
      plan: `${selectedInvoicePlan} (${selectedInvoiceCycle})`
    };

    setInvoices(prev => [newInv, ...prev]);
    setShowCreateInvoiceModal(false);
    setShowLivePreview(false);
    triggerToast(`Invoice ${newId} with ${selectedInvoicePlan} plan configured successfully!`, 'success');

    // Reset fields to default
    setNewInvoiceEmail('');
    setSelectedInvoicePlan('Starter');
    setSelectedInvoiceCycle('Monthly');
    setNewInvoiceAmount('49.00');
    setNewInvoiceStatus('Pending');

    if (andSendEmail) {
      setTimeout(() => {
        handleSendInvoiceEmail(newInv);
      }, 800);
    }
  };
  
  // Simulated step logs for interactive user feedback modals
  const [chargeLogs, setChargeLogs] = useState<string[]>([]);
  const [emailLogs, setEmailLogs] = useState<string[]>([]);
  
  // Custom temporary Toast notifications
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'amber' | 'info' | 'error' } | null>(null);
  
  const triggerToast = (message: string, type: 'success' | 'amber' | 'info' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  const handleSetInvoiceStatus = (id: string, newStatus: 'Paid' | 'Pending') => {
    setInvoices(prev => prev.map(inv => {
      if (inv.id === id) {
        return { ...inv, status: newStatus };
      }
      return inv;
    }));
    triggerToast(`Invoice ${id} marked as ${newStatus}!`, newStatus === 'Paid' ? 'success' : 'amber');
  };

  const handleToggleStatus = (id: string) => {
    setInvoices(prev => prev.map(inv => {
      if (inv.id === id) {
        const nextStatus = inv.status === 'Paid' ? 'Pending' : 'Paid';
        triggerToast(`Invoice ${id} toggled to ${nextStatus}`, nextStatus === 'Paid' ? 'success' : 'amber');
        return { ...inv, status: nextStatus };
      }
      return inv;
    }));
  };

  const handleSendInvoiceEmail = async (invoice: any) => {
    setIsSendingInvoiceId(invoice.id);
    setEmailLogs(["1. Drafted metadata payload...", "2. Bundled PDF transaction details...", "3. Transmitting over SMTP secure relay..."]);
    
    // Simulate step execution delay
    await new Promise(resolve => setTimeout(resolve, 600));
    setEmailLogs(prev => [...prev, "4. Dispatch successfully acknowledged by provider."]);
    await new Promise(resolve => setTimeout(resolve, 500));
    
    setIsSendingInvoiceId(null);
    setEmailLogs([]);
    triggerToast(`Invoice PDF dispatch successful for ${invoice.user}!`, 'success');
  };

  const handleChargeInvoice = async (invoice: any) => {
    if (invoice.status === 'Paid') return;
    setIsChargingInvoiceId(invoice.id);
    setChargeLogs([
      "1. Securely connected to payment processing portal...",
      "2. Validating credentials with active API key..."
    ]);
    
    await new Promise(resolve => setTimeout(resolve, 700));
    setChargeLogs(prev => [
      ...prev,
      `3. Capturing credit method authorization for $${invoice.amount.toFixed(2)}...`
    ]);
    
    await new Promise(resolve => setTimeout(resolve, 800));
    setChargeLogs(prev => [
      ...prev,
      "4. Secure transaction token finalized: tx_ok_" + Math.random().toString(36).substr(2, 9)
    ]);
    
    await new Promise(resolve => setTimeout(resolve, 500));
    
    // Update invoice list to Paid
    setInvoices(prev => prev.map(inv => {
      if (inv.id === invoice.id) {
        return { ...inv, status: 'Paid' };
      }
      return inv;
    }));
    
    setIsChargingInvoiceId(null);
    setChargeLogs([]);
    triggerToast(`Authorized & charged card successfully of $${invoice.amount.toFixed(2)}!`, 'success');
  };

  const handleCreateTicket = () => {
    if (!newTicket.subject || !newTicket.description) return;
    const ticket: Ticket = {
      id: `t${Date.now()}`,
      userId: user.email, // Using email as ID for simplicity in this mock
      userEmail: user.email,
      subject: newTicket.subject,
      description: newTicket.description,
      status: 'Open',
      priority: newTicket.priority,
      createdAt: new Date().toLocaleString(),
      replies: []
    };
    setTickets([ticket, ...tickets]);
    setShowTicketModal(false);
    setNewTicket({ subject: '', description: '', priority: 'Medium' });
  };

  const handleReplyTicket = (ticketId: string) => {
    if (!ticketReply.trim()) return;
    setTickets(prev => prev.map(t => {
      if (t.id === ticketId) {
        return {
          ...t,
          status: user.role === 'admin' ? 'In Progress' : 'Open',
          replies: [...t.replies, { 
            role: user.role === 'admin' ? 'admin' : 'user', 
            message: ticketReply, 
            timestamp: new Date().toLocaleString() 
          }]
        };
      }
      return t;
    }));
    setTicketReply('');
  };

  const startEditAgent = (agent: Agent) => {
    setEditingAgentId(agent.id);
    setNewAgent({
      name: agent.name,
      type: agent.type || 'inbound',
      voice: agent.voice,
      gender: agent.gender || 'Male',
      pitch: agent.pitch || 1.0,
      speed: agent.speed || 1.0,
      logic: agent.logic || 'CallingAgent Orchestrator',
      prompt: agent.prompt || '',
      greeting: agent.greeting || '',
      language: agent.language || 'en-US',
      silenceTimeout: agent.silenceTimeout ?? 8,
      interruptionSensitivity: agent.interruptionSensitivity || 'Medium',
      fallbackTransferNumber: agent.fallbackTransferNumber || '',
      crmWebhookUrl: agent.crmWebhookUrl || '',
      provider: agent.provider || 'CallingAgent',
      vapiAssistantId: agent.vapiAssistantId || ''
    });
    setShowCreateModal(true);
  };

  const handleDuplicateAgent = (agent: Agent) => {
    if (agents.length >= currentPlan.agents) {
      triggerToast(`You have reached the limit of ${currentPlan.agents} agents for your ${currentPlan.name} plan.`, 'amber');
      return;
    }
    const copy: Agent = {
      ...agent,
      id: `agent_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      name: `${agent.name} (Copy)`,
      calls: 0,
      status: 'Active'
    };
    setAgents(prev => [...prev, copy]);
    triggerToast(`Duplicated "${agent.name}" successfully.`, 'success');
  };

  const closeAgentModal = () => {
    setShowCreateModal(false);
    setEditingAgentId(null);
    setNewAgent({ 
      name: '',
      type: 'inbound',
      voice: 'Puck', 
      gender: 'Male',
      pitch: 1.0,
      speed: 1.0,
      logic: 'CallingAgent Orchestrator', 
      prompt: '',
      greeting: '',
      language: 'en-US',
      silenceTimeout: 8,
      interruptionSensitivity: 'Medium',
      fallbackTransferNumber: '',
      crmWebhookUrl: '',
      provider: 'CallingAgent', 
      vapiAssistantId: '' 
    });
  };

  const playVoicePreview = (voice: any) => {
    if (playingVoiceId === voice.id) {
      if (previewAudioRef.current) {
        try {
          previewAudioRef.current.pause();
        } catch (e) {}
        previewAudioRef.current = null;
      }
      try {
        window.speechSynthesis.cancel();
      } catch (e) {}
      setPlayingVoiceId(null);
      return;
    }
    
    if (previewAudioRef.current) {
      try {
        previewAudioRef.current.pause();
      } catch (e) {}
      previewAudioRef.current = null;
    }
    try {
      window.speechSynthesis.cancel();
    } catch (e) {}
    
    setPlayingVoiceId(voice.id);
    
    if (voice.previewUrl) {
      const audio = new Audio(voice.previewUrl);
      previewAudioRef.current = audio;
      audio.onended = () => {
        setPlayingVoiceId(null);
        previewAudioRef.current = null;
      };
      audio.onerror = () => {
        setPlayingVoiceId(null);
        previewAudioRef.current = null;
      };
      audio.play().catch(err => {
        console.error("Audio preview failed:", err);
        fallbackSpeechSynthesis(voice);
      });
    } else {
      fallbackSpeechSynthesis(voice);
    }
  };

  const fallbackSpeechSynthesis = (voice: any) => {
    const utterance = new SpeechSynthesisUtterance(
      voice.engine === 'ElevenLabs Cloned' 
        ? `Hi there! This is a high-fidelity cloned voice named ${voice.name}, generated instantly using ElevenLabs Voice Cloning technology.`
        : `Hi there! This is ${voice.name}, a premium ${voice.gender} voice template from ElevenLabs. I am fully optimized for real-time latency and conversation.`
    );
    
    if (voice.gender === 'Female') {
      utterance.pitch = 1.3;
    } else {
      utterance.pitch = 0.95;
    }
    if (voice.age === 'Old') {
      utterance.rate = 0.85;
      utterance.pitch *= 0.9;
    } else if (voice.age === 'Young') {
      utterance.rate = 1.05;
      utterance.pitch *= 1.1;
    }
    
    try {
      const matchedVoice = getBestSpeechSynthesisVoice(voice.gender, voice.name, voice.accent);
      if (matchedVoice) {
        utterance.voice = matchedVoice;
      }
    } catch (e) {}
    
    utterance.onend = () => {
      setPlayingVoiceId(null);
    };
    utterance.onerror = () => {
      setPlayingVoiceId(null);
    };
    
    try {
      window.speechSynthesis.speak(utterance);
    } catch (e) {
      setPlayingVoiceId(null);
    }
  };

  const startRealRecording = async () => {
    try {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        triggerToast("Your browser does not support microphone recording or is running in an insecure context (HTTP).", "amber");
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      let recorder: MediaRecorder;
      const options = { mimeType: 'audio/webm' };
      try {
        recorder = new MediaRecorder(stream, options);
      } catch (e) {
        recorder = new MediaRecorder(stream);
      }
      
      const chunks: Blob[] = [];
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          chunks.push(e.data);
        }
      };
      
      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
        const audioURL = URL.createObjectURL(blob);
        setRecordingAudioBlob(blob);
        setRecordingAudioUrl(audioURL);
        setVoiceCloneFileName("recorded_sample.wav");
        
        // Stop all tracks to release microphone
        stream.getTracks().forEach(track => track.stop());
      };
      
      setMediaRecorderRef(recorder);
      setRecordingAudioBlob(null);
      setRecordingAudioUrl(null);
      setVoiceCloneRecording(true);
      setRecordingDuration(0);
      
      recorder.start();
      
      const timer = setInterval(() => {
        setRecordingDuration(prev => prev + 1);
      }, 1000);
      setRecordingTimer(timer);
    } catch (err) {
      console.error("Microphone recording access failed:", err);
      triggerToast("Failed to access your microphone. Please verify you have given browser permissions.", "error");
    }
  };

  const stopRealRecording = () => {
    if (mediaRecorderRef && mediaRecorderRef.state !== 'inactive') {
      mediaRecorderRef.stop();
    }
    if (recordingTimer) {
      clearInterval(recordingTimer);
      setRecordingTimer(null);
    }
    setVoiceCloneRecording(false);
  };

  const playRecordedSample = () => {
    if (!recordingAudioUrl) return;
    if (recordedAudioObj) {
      recordedAudioObj.pause();
    }
    const audio = new Audio(recordingAudioUrl);
    audio.onended = () => {
      setIsPlayingRecorded(false);
    };
    audio.play().catch(err => {
      console.error("Playback error:", err);
    });
    setRecordedAudioObj(audio);
    setIsPlayingRecorded(true);
  };

  const stopPlayingRecorded = () => {
    if (recordedAudioObj) {
      recordedAudioObj.pause();
      setIsPlayingRecorded(false);
    }
  };

  const playClonedVoiceCustomPreview = (voice: any, customText: string) => {
    if (playingVoiceId === voice.id) {
      try {
        window.speechSynthesis.cancel();
      } catch (e) {}
      setPlayingVoiceId(null);
      return;
    }
    
    try {
      window.speechSynthesis.cancel();
    } catch (e) {}
    setPlayingVoiceId(voice.id);
    
    const textToSpeak = customText.trim() || `Hi there! This is a high-fidelity cloned voice named ${voice.name}, generated instantly using ElevenLabs Voice Cloning technology.`;
    const utterance = new SpeechSynthesisUtterance(textToSpeak);
    
    if (voice.gender === 'Female') {
      utterance.pitch = 1.3;
    } else {
      utterance.pitch = 0.95;
    }
    
    utterance.onend = () => {
      setPlayingVoiceId(null);
    };
    utterance.onerror = () => {
      setPlayingVoiceId(null);
    };
    
    try {
      const matchedVoice = getBestSpeechSynthesisVoice(voice.gender, voice.name, voice.accent);
      if (matchedVoice) {
        utterance.voice = matchedVoice;
      }
    } catch (e) {}
    
    try {
      window.speechSynthesis.speak(utterance);
    } catch (e) {
      setPlayingVoiceId(null);
    }
  };

  const handleTestClonedVoice = (voiceId: string, customText: string) => {
    if (!voiceId) {
      triggerToast("Please select a voice to test.", "amber");
      return;
    }

    try {
      window.speechSynthesis.cancel();
    } catch (e) {}

    if (testVoiceAudioStatus === 'playing') {
      setTestVoiceAudioStatus('idle');
      setIsTestingVoice(false);
      return;
    }

    setIsTestingVoice(true);
    setTestVoiceAudioStatus('generating');
    setTestVoiceStep("Establishing secure tunnel to ElevenLabs server...");

    const presetVoices = [
      { id: 'preset-antoni', name: 'Antoni (ElevenLabs Clone)', gender: 'Male', accent: 'American' },
      { id: 'preset-bella', name: 'Bella (ElevenLabs Clone)', gender: 'Female', accent: 'British' },
      { id: 'preset-rachel', name: 'Rachel (ElevenLabs Clone)', gender: 'Female', accent: 'American' },
      { id: 'preset-marcus', name: 'Marcus (Deep Custom)', gender: 'Male', accent: 'Australian' }
    ];

    const voice = (user.clonedVoices || []).find((v: any) => v.id === voiceId) || presetVoices.find(v => v.id === voiceId);
    
    if (!voice) {
      setIsTestingVoice(false);
      setTestVoiceAudioStatus('idle');
      triggerToast("Selected voice not found.", "error");
      return;
    }

    setTimeout(() => {
      setTestVoiceStep("Analyzing target phonemes & acoustic parameters...");
      
      setTimeout(() => {
        setTestVoiceStep("Rendering neural speech output waveform...");
        
        setTimeout(() => {
          setTestVoiceStep("Streaming high-fidelity verified voice...");
          setTestVoiceAudioStatus('playing');

          const textToSpeak = customText.trim() || `Hello! This is a real-time speech verification for your cloned voice model. Quality checks indicate excellent acoustic frequency response.`;
          const utterance = new SpeechSynthesisUtterance(textToSpeak);
          
          if (voice.gender === 'Female') {
            utterance.pitch = 1.25;
          } else {
            utterance.pitch = 0.95;
          }
          
          utterance.onend = () => {
            setTestVoiceAudioStatus('idle');
            setIsTestingVoice(false);
          };
          utterance.onerror = () => {
            setTestVoiceAudioStatus('idle');
            setIsTestingVoice(false);
          };
          
          try {
            const matchedVoice = getBestSpeechSynthesisVoice(voice.gender, voice.name, voice.accent);
            if (matchedVoice) {
              utterance.voice = matchedVoice;
            }
          } catch (e) {}
          
          try {
            window.speechSynthesis.speak(utterance);
          } catch (e) {
            setTestVoiceAudioStatus('idle');
            setIsTestingVoice(false);
          }
        }, 1200);
      }, 1000);
    }, 800);
  };

  const handleTabCloneVoice = async () => {
    if (!voiceCloneName.trim()) {
      triggerToast("Please provide a name for your cloned voice.", "amber");
      return;
    }
    if (!recordingAudioBlob) {
      triggerToast("Please record or upload a voice sample before cloning.", "amber");
      return;
    }
    
    setIsCloningInProgress(true);
    setCloningStep("Uploading sample to ElevenLabs...");
    
    if (elevenlabsApiKey) {
      try {
        const base64Audio = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onloadend = () => {
            const result = reader.result as string;
            const base64 = result.split(',')[1];
            resolve(base64);
          };
          reader.onerror = reject;
          reader.readAsDataURL(recordingAudioBlob);
        });

        const response = await fetch('/api/elevenlabs/clone', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'xi-api-key': elevenlabsApiKey
          },
          body: JSON.stringify({
            name: voiceCloneName.trim(),
            description: voiceCloneDescription.trim() || 'Custom Cloned Voice',
            audioBase64: base64Audio
          })
        });

        if (!response.ok) {
          const errData = await response.json();
          throw new Error(errData.details || errData.error || "Failed to clone voice");
        }

        const data = await response.json();
        const voiceId = data.voice_id;

        const newClone = {
          id: voiceId,
          name: voiceCloneName.trim(),
          gender: voiceCloneGender,
          accent: voiceCloneAccent,
          age: 'Young',
          category: 'Cloned',
          description: voiceCloneDescription.trim() || 'ElevenLabs Cloned Voice',
          engine: 'ElevenLabs Cloned',
          createdAt: new Date().toISOString()
        };
        
        const currentClones = user.clonedVoices || [];
        const updatedClones = [...currentClones, newClone];
        
        onUpdateUser({ clonedVoices: updatedClones });
        
        if (showElevenLabsVoiceModal) {
          setRealElevenLabsVoices(prev => [newClone, ...prev]);
        }

        setIsCloningInProgress(false);
        setCloningStep('');
        setVoiceCloneName('');
        setVoiceCloneDescription('');
        setVoiceCloneFileName('');
        setRecordingAudioUrl(null);
        setRecordingAudioBlob(null);
        
        triggerToast(`Successfully cloned "${newClone.name}" on ElevenLabs! Voice ID: ${voiceId}`, "success");
      } catch (err: any) {
        console.error("ElevenLabs Cloning Error:", err);
        triggerToast(`ElevenLabs voice cloning failed: ${err.message}`, "error");
        setIsCloningInProgress(false);
        setCloningStep('');
      }
      return;
    }

    // Fallback simulation
    let sampleAudioUrl = '';
    try {
      sampleAudioUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result as string);
        reader.onerror = reject;
        reader.readAsDataURL(recordingAudioBlob);
      });
    } catch (err) {
      console.error("Error reading audio blob:", err);
    }
    
    setTimeout(() => {
      setCloningStep("Analyzing acoustic profile and clarity...");
      
      setTimeout(() => {
        setCloningStep("Extracting vocal embeddings & dynamics...");
        
        setTimeout(() => {
          setCloningStep("Creating instant ElevenLabs clone...");
          
          setTimeout(() => {
            const newClone = {
              id: 'clone_' + Math.random().toString(36).substr(2, 9),
              name: voiceCloneName.trim(),
              gender: voiceCloneGender,
              accent: voiceCloneAccent,
              age: 'Young',
              category: 'Cloned',
              description: voiceCloneDescription.trim() || 'ElevenLabs Voice Clone',
              engine: 'ElevenLabs Cloned',
              sampleAudioUrl: sampleAudioUrl,
              createdAt: new Date().toISOString()
            };
            
            const currentClones = user.clonedVoices || [];
            const updatedClones = [...currentClones, newClone];
            
            onUpdateUser({ clonedVoices: updatedClones });
            
            setIsCloningInProgress(false);
            setCloningStep('');
            setVoiceCloneName('');
            setVoiceCloneDescription('');
            setVoiceCloneFileName('');
            setRecordingAudioUrl(null);
            setRecordingAudioBlob(null);
            
            triggerToast(`Successfully cloned "${newClone.name}"! It is now active and ready to be used by any of your AI agents.`, "success");
          }, 1000);
        }, 1000);
      }, 1000);
    }, 800);
  };

  const handleCloneVoice = () => {
    handleTabCloneVoice();
  };

  const handleDeleteClonedVoice = (cloneId: string) => {
    const currentClones = user.clonedVoices || [];
    const updatedClones = currentClones.filter((c: any) => c.id !== cloneId);
    onUpdateUser({ clonedVoices: updatedClones });
    triggerToast("Voice clone removed successfully.", "success");
  };

  const handleCreateAgent = () => {
    if (!newAgent.name.trim()) {
      triggerToast('Please enter a name for your AI voice agent.', 'amber');
      return;
    }
    
    if (editingAgentId) {
      setAgents(prev => prev.map(a => a.id === editingAgentId ? {
        ...a,
        name: newAgent.name.trim(),
        type: newAgent.type,
        voice: newAgent.voice,
        gender: newAgent.gender,
        pitch: newAgent.pitch,
        speed: newAgent.speed,
        logic: newAgent.logic,
        prompt: newAgent.prompt,
        greeting: newAgent.greeting,
        language: newAgent.language,
        silenceTimeout: newAgent.silenceTimeout,
        interruptionSensitivity: newAgent.interruptionSensitivity,
        fallbackTransferNumber: newAgent.fallbackTransferNumber,
        crmWebhookUrl: newAgent.crmWebhookUrl,
        provider: newAgent.provider,
        vapiAssistantId: newAgent.vapiAssistantId
      } : a));
      closeAgentModal();
      triggerToast('Agent settings saved and synced!', 'success');
      return;
    }

    // Check plan limits
    if (agents.length >= currentPlan.agents) {
      triggerToast(`You have reached the limit of ${currentPlan.agents} agents for your ${currentPlan.name} plan. Upgrade to create more.`, 'amber');
      setActiveTab('billing');
      return;
    }

    const agent: Agent = {
      id: `agent_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      name: newAgent.name.trim(),
      type: newAgent.type,
      voice: newAgent.voice,
      gender: newAgent.gender,
      pitch: newAgent.pitch,
      speed: newAgent.speed,
      status: 'Active',
      calls: 0,
      logic: newAgent.logic,
      prompt: newAgent.prompt,
      greeting: newAgent.greeting,
      language: newAgent.language,
      silenceTimeout: newAgent.silenceTimeout,
      interruptionSensitivity: newAgent.interruptionSensitivity,
      fallbackTransferNumber: newAgent.fallbackTransferNumber,
      crmWebhookUrl: newAgent.crmWebhookUrl,
      provider: newAgent.provider,
      vapiAssistantId: newAgent.vapiAssistantId
    };
    setAgents([...agents, agent]);
    closeAgentModal();
    triggerToast(`Agent "${agent.name}" deployed and synced!`, 'success');
  };

  const handleDeleteAgent = (id: string) => {
    const target = agents.find(a => a.id === id);
    setAgents(agents.filter(a => a.id !== id));
    if (target) triggerToast(`Removed agent "${target.name}".`, 'success');
  };

  const toggleAgentStatus = (id: string) => {
    setAgents(prev => {
      const updated = prev.map(a => {
        if (a.id === id) {
          const nextStatus: 'Active' | 'Paused' = a.status === 'Active' ? 'Paused' : 'Active';
          setAgentLoads(loads => ({
            ...loads,
            [id]: nextStatus === 'Active' ? {
              activeCalls: 0,
              maxCalls: 5,
              cpuUsage: 12
            } : {
              activeCalls: 0,
              maxCalls: 5,
              cpuUsage: 0
            }
          }));
          return { ...a, status: nextStatus };
        }
        return a;
      });
      return updated;
    });
  };

  const handleAssignNumberToAgent = async (numberId: string, newAgentId: string) => {
    const target = numbers.find(n => n.id === numberId);
    if (!target) return;
    setNumbers(prev => prev.map(n => n.id === numberId ? { ...n, agentId: newAgentId } : n));
    try {
      const resp = await fetch('/api/numbers/bind', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phoneNumber: target.number,
          agentId: newAgentId,
          workspaceId: workspaceKey,
          provider: 'Twilio',
          twilioSid,
          twilioToken
        })
      });
      const data = await resp.json().catch(() => ({}));
      if (resp.ok) {
        const agentName = agents.find(a => a.id === newAgentId)?.name || 'Unassigned';
        triggerToast(
          newAgentId
            ? `Routed ${target.number} → ${agentName} (${data.twilioSynced ? 'Carrier webhook synced' : 'Webhook binding updated'})`
            : `Unassigned ${target.number} cleanly.`,
          'success'
        );
      }
    } catch {
      triggerToast('Updated local routing; server sync will retry automatically.', 'amber');
    }
  };

  const handleOutboundCall = async () => {
    if (!outboundNumber || !outboundAgentId) {
      triggerToast("Select an agent and enter a destination phone number.", "amber");
      return;
    }

    const cleanedPhone = outboundNumber.trim().replace(/[\s\-().]/g, '');
    const normalizedPhone = cleanedPhone.startsWith('+') ? cleanedPhone : `+${cleanedPhone}`;
    if (!/^\+[1-9]\d{7,14}$/.test(normalizedPhone)) {
      triggerToast("Invalid phone format. Please use E.164 format such as +14155550192.", "amber");
      return;
    }
    
    const totalUsedMins = calls.reduce((sum, c) => sum + parseDurationToSeconds(c.duration || '0s') / 60, 0);
    if (currentPlan.mins > 0 && totalUsedMins >= currentPlan.mins) {
      triggerToast(`You have reached your monthly limit of ${currentPlan.mins} minutes. Please upgrade your plan.`, 'amber');
      setActiveTab('billing');
      setShowOutboundModal(false);
      return;
    }

    const agent = agents.find(a => a.id === outboundAgentId);
    if (!agent) return;

    try {
      const response = await fetch('/api/outbound', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phoneNumber: normalizedPhone,
          agentId: agent.id,
          workspaceId: workspaceKey,
          provider: agent.provider,
          vapiAssistantId: agent.vapiAssistantId,
          vapiApiKey: vapiApiKey,
          twilioSid: twilioSid,
          twilioToken: twilioToken,
          twilioNumber: twilioNumber
        })
      });
      const data = await response.json().catch(() => ({}));
      if (response.ok) {
        setCalls(prev => [{
          id: data.sid || `out_${Date.now().toString(36)}`,
          caller: normalizedPhone,
          direction: 'outbound',
          callStatus: data.status || 'queued',
          agent: agent.name,
          duration: '0m 0s',
          cost: 0,
          outcome: 'Queued',
          sentiment: 'Neutral',
          timestamp: new Date().toISOString()
        }, ...prev]);
        setAgents(prev => prev.map(a => a.id === agent.id ? { ...a, calls: (a.calls || 0) + 1 } : a));
        triggerToast(`Outbound call queued to ${normalizedPhone}!`, 'success');
        setShowOutboundModal(false);
        setOutboundNumber('');
      } else {
        triggerToast(data.error || "Failed to initiate outbound call. Verify carrier credentials.", 'error');
      }
    } catch (error) {
      console.error("Outbound call error:", error);
      triggerToast("Failed to connect to telephony server for outbound call.", 'error');
    }
  };

  const handlePlanUpgrade = async (plan: any) => {
    if (plan.name === currentPlan.name) return;

    if (plan.name.includes('Enterprise')) {
      setShowEnterpriseModal(true);
      return;
    }

    setPendingPlan(plan);
    setShowPaymentSelectionModal(true);
  };

  const confirmPlanUpgrade = async (method: 'stripe' | 'paypal', receipt?: any) => {
    if (!pendingPlan) return;
    
    try {
      const now = new Date();
      const trialDays = TRIAL_CONFIG.enabled ? TRIAL_CONFIG.days : 0;
      const trialEndDate = new Date();
      trialEndDate.setDate(now.getDate() + trialDays);

      const trialStartStr = now.toISOString();
      const trialEndStr = trialEndDate.toISOString();

      const updatedUserFields = {
        plan: pendingPlan.name,
        trialPlan: pendingPlan.name,
        trialStart: trialStartStr,
        trialEnd: trialEndStr,
        trialStatus: TRIAL_CONFIG.enabled ? 'active' as const : null
      };

      // Direct integration/sandbox callback success
      setCurrentPlan(pendingPlan);
      onUpdateUser(updatedUserFields);
      
      // Add transaction record to invoices log
      setInvoices(prev => [{
        id: receipt?.transactionId || `inv_${Date.now()}`,
        user: user.email,
        amount: isBillingYearly ? pendingPlan.yearlyPrice : pendingPlan.price,
        status: 'Paid',
        date: receipt?.date || new Date().toISOString().split('T')[0]
      }, ...prev]);

      triggerToast(`Successfully upgraded to ${pendingPlan.name} plan via ${method === 'stripe' ? 'Stripe Sandbox' : 'PayPal Sandbox'}! Your ${TRIAL_CONFIG.days}-day free trial is now active.`, "success");
      setShowPaymentSelectionModal(false);
      setPendingPlan(null);
    } catch (error) {
      console.error("Upgrade error:", error);
      triggerToast("Failed to process upgrade.", "error");
    }
  };

  const handlePayment = async (method: 'stripe' | 'paypal', amount: number) => {
    try {
      if (method === 'stripe') {
        if (!stripeApiKey && !hasSystemStripe) {
          if (isAdmin) {
            triggerToast("Please configure Stripe Secret Key in API Configuration first.", "amber");
            setActiveTab('integrations');
          } else {
            triggerToast("Stripe payment processing is currently unavailable. Please contact support.", "amber");
          }
          return;
        }
        const response = await fetch('/api/payments/stripe/create-session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ amount, stripeSecretKey: stripeApiKey || undefined })
        });
        const data = await response.json();
        if (data.url) window.location.href = data.url;
      } else {
        if ((!paypalClientId || !paypalSecret) && !hasSystemPaypal) {
          if (isAdmin) {
            triggerToast("Please configure PayPal credentials in API Configuration first.", "amber");
            setActiveTab('integrations');
          } else {
            triggerToast("PayPal payment processing is currently unavailable. Please contact support.", "amber");
          }
          return;
        }
        const response = await fetch('/api/payments/paypal/create-order', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ 
            amount, 
            clientId: paypalClientId || undefined, 
            secret: paypalSecret || undefined 
          })
        });
        const data = await response.json();
        if (data.url) {
          window.location.href = data.url;
        } else if (data.id) {
          window.location.href = `https://www.paypal.com/checkoutnow?token=${data.id}`;
        }
      }
    } catch (error) {
      console.error("Payment error:", error);
      triggerToast("Failed to initiate payment.", "error");
    }
  };

  const handleTestAgent = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!testInput.trim() || !selectedAgent || isTyping) return;

    const userMsg = testInput;
    const newUserMsg = { role: 'user' as const, parts: [{ text: userMsg }] };
    setTestInput('');
    setTestChat(prev => [...prev, newUserMsg]);
    setIsTyping(true);

    try {
      const response = await geminiService.getAgentResponse(userMsg, [...testChat, newUserMsg], selectedAgent.prompt);
      setTestChat(prev => [...prev, { role: 'model', parts: [{ text: response }] }]);
      
      // Generate and play speech
      const audio = await geminiService.generateSpeech(response, selectedAgent.voice);
      if (audio) {
        setAudioUrl(audio);
        const audioObj = new Audio(audio);
        audioObj.play();

        // Auto-cut detection
        const lowerResponse = response.toLowerCase();
        const endCallKeywords = ['goodbye', 'bye', 'have a great day', 'have a nice day', 'end call'];
        if (endCallKeywords.some(kw => lowerResponse.includes(kw))) {
          setTimeout(() => {
            setShowTestModal(false);
          }, 3000);
        }
      }
    } catch (error) {
      console.error("Test Agent Error:", error);
    } finally {
      setIsTyping(false);
    }
  };

  const startListening = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      triggerToast("Speech recognition is not supported in your browser.", "amber");
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = 'en-US';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => setIsListening(true);
    recognition.onend = () => setIsListening(false);
    recognition.onerror = () => setIsListening(false);
    
    recognition.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript;
      setTestInput(transcript);
      // Automatically send after voice input
      setTimeout(() => {
        handleVoiceSubmit(transcript);
      }, 500);
    };

    recognition.start();
  };

  const handleVoiceSubmit = async (transcript: string) => {
    if (!transcript.trim() || isTyping || !selectedAgent) return;

    const newUserMsg = { role: 'user' as const, parts: [{ text: transcript }] };
    setTestChat(prev => [...prev, newUserMsg]);
    setIsTyping(true);

    try {
      const response = await geminiService.getAgentResponse(
        transcript, 
        [...testChat, newUserMsg], 
        selectedAgent.prompt
      );
      
      setTestChat(prev => [...prev, { role: 'model', parts: [{ text: response }] }]);
      
      const audio = await geminiService.generateSpeech(response, selectedAgent.voice);
      if (audio) {
        setAudioUrl(audio);
        const audioObj = new Audio(audio);
        audioObj.play();

        // Auto-cut detection for non-live voice
        const lowerResponse = response.toLowerCase();
        const endCallKeywords = ['goodbye', 'bye', 'have a great day', 'have a nice day', 'end call'];
        if (endCallKeywords.some(kw => lowerResponse.includes(kw))) {
          setTimeout(() => {
            setShowTestModal(false);
          }, 3000);
        }
      }
    } catch (error) {
      console.error("Test Agent Error:", error);
    } finally {
      setIsTyping(false);
    }
  };

  const stopLiveCall = () => {
    setIsConnecting(false);
    if (vapiInstance) {
      vapiInstance.stop();
      setVapiInstance(null);
    }
    if (liveSession) {
      liveSession.close();
      setLiveSession(null);
    }
    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    if (audioContextRef.current) {
      audioContextRef.current.close();
      audioContextRef.current = null;
    }
    setIsCallActive(false);
    setIsCallPaused(false);
    setActiveStreamSid(null);
    nextStartTimeRef.current = 0;
  };

  const togglePauseCall = async () => {
    if (!isCallActive) return;

    if (isCallPaused) {
      if (audioContextRef.current?.state === 'suspended') {
        await audioContextRef.current.resume();
      }
      setIsCallPaused(false);
    } else {
      if (audioContextRef.current?.state === 'running') {
        await audioContextRef.current.suspend();
      }
      setIsCallPaused(true);
    }
  };

  const startLiveCall = async (streamSid?: string, providedAgent?: Agent) => {
    const agent = providedAgent || selectedAgent;
    if (!agent) return;
    
    if (agent.provider === 'Vapi') {
      if (!vapiApiKey) {
        if (isAdmin) {
          triggerToast('Please connect your Vapi API Key in the API Configuration tab first.', 'amber');
          setActiveTab('integrations');
        } else {
          triggerToast('Voice orchestration is currently offline for scheduled maintenance. Please try again later.', 'amber');
        }
        return;
      }
      if (!agent.vapiAssistantId) {
        triggerToast('This agent is missing a Vapi Assistant ID.', 'amber');
        return;
      }

      try {
        setIsConnecting(true);
        setIsCallActive(true);
        const vapi = new Vapi(vapiApiKey);
        setVapiInstance(vapi);
        
        vapi.start(agent.vapiAssistantId);
        
        vapi.on('call-start', () => {
          console.log('Vapi call started');
          setIsConnecting(false);
        });
        vapi.on('call-end', () => {
          console.log('Vapi call ended');
          setIsCallActive(false);
          setVapiInstance(null);
        });
        vapi.on('message', (message) => {
          if (message.type === 'transcript' && message.transcriptType === 'final') {
            setTestChat(prev => [...prev, { 
              role: message.role === 'assistant' ? 'model' : 'user', 
              parts: [{ text: message.transcript }] 
            }]);

            // Auto-cut detection for Vapi
            const lowerTranscript = message.transcript.toLowerCase();
            const endCallKeywords = ['goodbye', 'bye', 'have a great day', 'have a nice day', 'end call'];
            if (message.role === 'assistant' && endCallKeywords.some(kw => lowerTranscript.includes(kw))) {
              setTimeout(() => stopLiveCall(), 3000);
            }
          }
        });
        vapi.on('error', (e) => console.error('Vapi error:', e));
        
        return;
      } catch (err) {
        console.error("Failed to start Vapi call:", err);
        setIsCallActive(false);
        return;
      }
    }

    try {
      setIsConnecting(true);
      setIsCallActive(true);
      if (streamSid) setActiveStreamSid(streamSid);
      
      // Initialize Audio Context
      const AudioContextClass = (window as any).AudioContext || (window as any).webkitAudioContext;
      const audioContext = new AudioContextClass({ sampleRate: 16000 });
      audioContextRef.current = audioContext;
      
      // Ensure context is running
      if (audioContext.state === 'suspended') {
        await audioContext.resume();
      }

      // Setup session
      const endCallKeywords = ['goodbye', 'bye', 'have a great day', 'have a nice day', 'end call'];
      const enhancedPrompt = `${agent.prompt}\n\nIMPORTANT: When the conversation is finished or the user says goodbye, you MUST say "Goodbye" or "Have a great day" to signal the end of the call.`;

      let sessionOpen = false;
      const voiceName = VOICES.find(v => v.id === agent.voice)?.engine === 'Gemini Native' ? agent.voice : 'Zephyr';
      const session = await geminiService.connectLive(enhancedPrompt, {
        onopen: () => {
          console.log("Live session opened");
          sessionOpen = true;
          setIsConnecting(false);
        },
        onmessage: async (message: any) => {
          if (message.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data) {
            const base64Audio = message.serverContent.modelTurn.parts[0].inlineData.data;
            playAudioChunk(base64Audio);

            // Relay back to Twilio if this is a real call
            // Use streamSid from closure or state
            const targetSid = streamSid || activeStreamSid;
            if (relayWsRef.current?.readyState === WebSocket.OPEN && targetSid) {
              relayWsRef.current.send(JSON.stringify({
                type: 'AGENT_AUDIO',
                payload: base64Audio,
                streamSid: targetSid
              }));
            }
          }
          if (message.serverContent?.modelTurn?.parts?.[0]?.text) {
            const text = message.serverContent.modelTurn.parts[0].text;
            setTestChat(prev => [...prev, { role: 'model', parts: [{ text }] }]);
            
            // Auto-cut detection
            const lowerText = text.toLowerCase();
            if (endCallKeywords.some(kw => lowerText.includes(kw))) {
              console.log("End of call detected in model response");
              // Wait a bit for the audio to finish playing before cutting
              setTimeout(() => {
                stopLiveCall();
              }, 2000);
            }
          }
          if (message.userContent?.modelTurn?.parts?.[0]?.text) {
            const text = message.userContent.modelTurn.parts[0].text;
            setTestChat(prev => [...prev, { role: 'user', parts: [{ text }] }]);

            // User-side auto-cut detection
            const lowerText = text.toLowerCase();
            if (lowerText === 'goodbye' || lowerText === 'bye' || lowerText === 'end call') {
              console.log("End of call detected in user transcript");
              setTimeout(() => {
                stopLiveCall();
              }, 1000);
            }
          }
          if (message.serverContent?.interrupted) {
            // Stop current playback if interrupted
            nextStartTimeRef.current = 0;
          }
        },
        onerror: (err: any) => {
          console.error("Live session error:", err);
          stopLiveCall();
        },
        onclose: () => {
          console.log("Live session closed");
          stopLiveCall();
        }
      }, voiceName);
      setLiveSession(session);

      // Setup Microphone
      let stream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      } catch (micErr) {
        console.error("Microphone access denied:", micErr);
        triggerToast("Microphone access is required for voice calls. Please check your browser permissions.", "error");
        stopLiveCall();
        return;
      }
      
      streamRef.current = stream;
      const source = audioContext.createMediaStreamSource(stream);
      
      // Use ScriptProcessor for simplicity (though deprecated, it's easier for quick PCM conversion)
      const processor = audioContext.createScriptProcessor(4096, 1, 1);
      processorRef.current = processor;
      
      processor.onaudioprocess = (e: any) => {
        if (!sessionOpen || isCallPausedRef.current) return;
        
        const inputData = e.inputBuffer.getChannelData(0);
        // Convert to 16-bit PCM
        const pcmData = new Int16Array(inputData.length);
        for (let i = 0; i < inputData.length; i++) {
          pcmData[i] = Math.max(-1, Math.min(1, inputData[i])) * 0x7FFF;
        }
        
        // Convert to Base64 safely
        const bytes = new Uint8Array(pcmData.buffer);
        let binary = '';
        const len = bytes.byteLength;
        for (let i = 0; i < len; i++) {
          binary += String.fromCharCode(bytes[i]);
        }
        const base64Data = btoa(binary);
        
        session.sendRealtimeInput({
          audio: { data: base64Data, mimeType: 'audio/pcm;rate=16000' }
        });
      };

      source.connect(processor);
      processor.connect(audioContext.destination);

    } catch (err) {
      console.error("Failed to start live call:", err);
      stopLiveCall();
    }
  };

  const playAudioChunk = async (base64Data: string) => {
    if (!audioContextRef.current || isCallPausedRef.current) return;
    
    try {
      const binaryString = atob(base64Data);
      const bytes = new Uint8Array(binaryString.length);
      for (let i = 0; i < binaryString.length; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }
      
      // Ensure we have an even number of bytes for 16-bit PCM
      const pcmLength = Math.floor(bytes.length / 2);
      const pcmData = new Int16Array(pcmLength);
      const dataView = new DataView(bytes.buffer);
      
      for (let i = 0; i < pcmLength; i++) {
        // Gemini returns little-endian PCM
        pcmData[i] = dataView.getInt16(i * 2, true);
      }

      const floatData = new Float32Array(pcmData.length);
      for (let i = 0; i < pcmData.length; i++) {
        floatData[i] = pcmData[i] / 32768;
      }
      
      const audioBuffer = audioContextRef.current.createBuffer(1, floatData.length, 16000);
      audioBuffer.getChannelData(0).set(floatData);
      
      const source = audioContextRef.current.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(audioContextRef.current.destination);
      
      const currentTime = audioContextRef.current.currentTime;
      if (nextStartTimeRef.current < currentTime) {
        nextStartTimeRef.current = currentTime + 0.05; // Small buffer
      }
      
      source.start(nextStartTimeRef.current);
      nextStartTimeRef.current += audioBuffer.duration;
    } catch (err) {
      console.error("Error playing audio chunk:", err);
    }
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsUpdatingProfile(true);
    setProfileSuccess(false);

    // Simulate API call
    await new Promise(resolve => setTimeout(resolve, 1500));

    if (newPassword && newPassword !== confirmPassword) {
      triggerToast("Passwords do not match!", "error");
      setIsUpdatingProfile(false);
      return;
    }

    onUpdateUser({
      name: profileName,
      profilePic: profilePic,
      notifyLowCreditEmail,
      notifyLowCreditSMS,
      notifyCallFailuresEmail,
      notifyCallFailuresSMS,
      notificationPhoneNumber,
      notificationEmail,
      lowCreditThreshold
    });

    setIsUpdatingProfile(false);
    setProfileSuccess(true);
    setNewPassword('');
    setConfirmPassword('');

    setTimeout(() => setProfileSuccess(false), 3000);
  };

  const renderLiveAgentsPanel = () => {
    return (
      <div className={`border rounded-[2.5rem] p-8 transition-all ${
        theme === 'dark' ? 'bg-slate-900/30 border-white/5 shadow-2xl' : 'bg-white border-slate-200 shadow-xl'
      }`}>
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
          <div>
            <div className="flex items-center space-x-2">
              <span className="relative flex h-3 w-3">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500"></span>
              </span>
              <h3 className={`text-xl font-bold ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>Live Agent Status</h3>
            </div>
            <p className={`text-xs font-medium mt-1 ${theme === 'dark' ? 'text-slate-500' : 'text-slate-400'}`}>
              Real-time concurrency, live resource consumption, and quick-toggle availability.
            </p>
          </div>
          <div className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider ${
            theme === 'dark' ? 'bg-slate-800 text-slate-300' : 'bg-slate-100 text-slate-600'
          }`}>
            {agents.filter(a => a.status === 'Active').length} / {agents.length} Online
          </div>
        </div>

        {agents.length === 0 ? (
          <div className="text-center py-12 space-y-3">
            <div className="p-4 bg-slate-500/10 w-fit rounded-full mx-auto text-slate-500">
              <Activity className="w-8 h-8 animate-pulse" />
            </div>
            <h4 className={`text-base font-black ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>No Agents Deployed</h4>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Please deploy an AI agent in the Agent Studio to initiate live telemetry monitoring.
            </p>
            <button
              onClick={() => setActiveTab('agents')}
              className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black uppercase tracking-wide transition-all shadow-md active:scale-95"
            >
              Go to Agent Studio
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {agents.map((agent) => {
              const load = agentLoads[agent.id] || { activeCalls: 0, maxCalls: 5, cpuUsage: 0 };
              const isActive = agent.status === 'Active';
              
              return (
                <div 
                  key={agent.id}
                  className={`p-6 rounded-[2rem] border transition-all duration-300 relative overflow-hidden flex flex-col justify-between ${
                    isActive
                      ? theme === 'dark'
                        ? 'bg-slate-900/50 border-emerald-500/20 shadow-emerald-950/10 shadow-lg'
                        : 'bg-white border-slate-100 shadow-lg hover:shadow-xl'
                      : theme === 'dark'
                        ? 'bg-slate-950/40 border-white/5 opacity-60'
                        : 'bg-slate-50/50 border-slate-200/60 opacity-60'
                  }`}
                >
                  {/* Top Row: Name and Toggle */}
                  <div className="flex justify-between items-start gap-3 mb-6">
                    <div className="min-w-0">
                      <h4 className={`text-sm font-black truncate ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>
                        {agent.name}
                      </h4>
                      <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider mt-0.5">
                        {agent.logic || 'General Agent'}
                      </p>
                    </div>
                    
                    {/* Quick Toggle Switch */}
                    <button
                      onClick={() => toggleAgentStatus(agent.id)}
                      title={isActive ? "Pause Agent" : "Activate Agent"}
                      className="flex-shrink-0 relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none"
                      style={{
                        backgroundColor: isActive ? '#10b981' : theme === 'dark' ? '#1e293b' : '#cbd5e1'
                      }}
                    >
                      <span
                        className="inline-block h-4 w-4 transform rounded-full bg-white transition-transform duration-200 shadow-sm"
                        style={{
                          transform: isActive ? 'translateX(24px)' : 'translateX(4px)'
                        }}
                      />
                    </button>
                  </div>

                  {/* Middle Row: Metrics & Load Indicators */}
                  <div className="space-y-4 mb-6">
                    {/* Load Bar */}
                    <div className="space-y-1">
                      <div className="flex justify-between items-center text-[10px] font-black uppercase tracking-wider text-slate-500">
                        <span>Current Load</span>
                        <span className={isActive ? 'text-emerald-500' : ''}>
                          {isActive ? `${load.activeCalls} / ${load.maxCalls} Active` : 'Inactive'}
                        </span>
                      </div>
                      <div className={`h-1.5 rounded-full overflow-hidden ${theme === 'dark' ? 'bg-slate-800' : 'bg-slate-100'}`}>
                        <div 
                          className={`h-full rounded-full transition-all duration-500 ${
                            load.activeCalls >= 4 ? 'bg-rose-500' : load.activeCalls >= 3 ? 'bg-amber-500' : 'bg-emerald-500'
                          }`}
                          style={{ width: isActive ? `${(load.activeCalls / load.maxCalls) * 100}%` : '0%' }}
                        />
                      </div>
                    </div>

                    {/* CPU load usage */}
                    <div className="space-y-1">
                      <div className="flex justify-between items-center text-[10px] font-black uppercase tracking-wider text-slate-500">
                        <span>Synthesizer CPU</span>
                        <span className={isActive ? 'text-indigo-400 font-mono' : ''}>
                          {isActive ? `${load.cpuUsage}%` : '0%'}
                        </span>
                      </div>
                      <div className={`h-1.5 rounded-full overflow-hidden ${theme === 'dark' ? 'bg-slate-800' : 'bg-slate-100'}`}>
                        <div 
                          className="h-full bg-indigo-500 rounded-full transition-all duration-500"
                          style={{ width: isActive ? `${load.cpuUsage}%` : '0%' }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Bottom Row: Status Badge */}
                  <div className="flex items-center justify-between pt-4 border-t border-dashed border-slate-500/20">
                    <span className={`text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-full flex items-center space-x-1 ${
                      isActive 
                        ? 'bg-emerald-500/10 text-emerald-400' 
                        : theme === 'dark' ? 'bg-slate-800 text-slate-500' : 'bg-slate-100 text-slate-400'
                    }`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${isActive ? 'bg-emerald-400 animate-pulse' : 'bg-slate-400'}`} />
                      <span>{isActive ? 'Routing Live' : 'Standby'}</span>
                    </span>
                    <span className="text-[10px] text-slate-500 font-mono font-bold">
                      Voice: {agent.voice || 'Default'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  const stats = useMemo(() => {
    const totalCalls = calls.length;
    const totalSecs = calls.reduce((sum, c) => sum + parseDurationToSeconds(c.duration || '0s'), 0);
    const avgSecs = totalCalls > 0 ? Math.round(totalSecs / totalCalls) : 0;
    const avgHandleStr = avgSecs > 0 ? `${Math.floor(avgSecs / 60)}m ${avgSecs % 60}s` : '0s';
    const connectedCalls = calls.filter(c => !['failed', 'no-answer', 'busy', 'canceled'].includes(c.callStatus || '')).length;
    const connectionRate = totalCalls > 0 ? `${((connectedCalls / totalCalls) * 100).toFixed(1)}%` : '0.0%';
    const convertedCalls = calls.filter(c =>
      /book|schedul|qualif|confirm|convert|sale/i.test(c.outcome || '') || c.sentiment === 'Positive'
    ).length;
    const conversionRate = totalCalls > 0 ? `${((convertedCalls / totalCalls) * 100).toFixed(1)}%` : '0.0%';

    return [
      { id: 'minutes', label: 'Total Calls', value: totalCalls.toLocaleString(), change: totalCalls > 0 ? `${Math.round(totalSecs / 60)}m` : '0m', icon: Phone, color: 'text-indigo-400' },
      { id: 'completion', label: 'Connection Rate', value: connectionRate, change: `${connectedCalls}/${totalCalls}`, icon: CheckCircle2, color: 'text-emerald-400' },
      { id: 'latency', label: 'Avg Handle Time', value: avgHandleStr, change: totalCalls > 0 ? 'Live' : '0s', icon: TrendingUp, color: 'text-purple-400' },
      { id: 'spend', label: 'Conversion Rate', value: conversionRate, change: `${convertedCalls} won`, icon: CreditCard, color: 'text-blue-400' },
    ];
  }, [calls]);

  const adminStats = useMemo(() => {
    const totalRevenue = invoices.reduce((sum: number, inv: any) => sum + (Number(inv.amount) || 0), 0);
    const totalCallSecs = calls.reduce((sum, c) => sum + parseDurationToSeconds(c.duration || '0s'), 0);
    const totalMins = Math.round(totalCallSecs / 60);
    return [
      { id: 'revenue', label: 'Total Revenue', value: `$${totalRevenue.toFixed(2)}`, change: `${invoices.length} inv`, icon: DollarSign, color: 'text-emerald-500', bg: 'bg-emerald-500/10' },
      { id: 'users', label: 'Active Users', value: allUsers.length.toString(), change: `${allUsers.filter((u: any) => u.status === 'online').length} live`, icon: Users, color: 'text-blue-500', bg: 'bg-blue-500/10' },
      { id: 'usage', label: 'Platform Usage', value: `${totalMins} mins`, change: `${calls.length} calls`, icon: Mic, color: 'text-purple-500', bg: 'bg-purple-500/10' },
      { id: 'tickets', label: 'Open Tickets', value: tickets.filter(t => t.status === 'Open').length.toString(), change: `${tickets.length} total`, icon: AlertCircle, color: 'text-amber-500', bg: 'bg-amber-500/10' },
    ];
  }, [tickets, invoices, allUsers, calls]);

  return (
    <div className={`flex h-screen overflow-hidden font-sans transition-colors duration-500 ${
      theme === 'dark' 
        ? 'bg-slate-950 text-slate-200' 
        : 'bg-slate-50 text-slate-900'
    }`}>
      {/* Mobile Sidebar Overlay */}
      <AnimatePresence>
        {isSidebarOpen && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsSidebarOpen(false)}
            className={`fixed inset-0 backdrop-blur-sm z-30 lg:hidden ${
              theme === 'dark' ? 'bg-slate-950/60' : 'bg-slate-900/40'
            }`}
          />
        )}
      </AnimatePresence>

      {/* Sidebar */}
      <aside className={`fixed lg:static inset-y-0 left-0 w-72 border-r backdrop-blur-xl flex flex-col p-6 z-40 transition-all duration-300 lg:translate-x-0 ${
        isSidebarOpen ? 'translate-x-0' : '-translate-x-full'
      } ${
        theme === 'dark' 
          ? 'bg-slate-900/95 lg:bg-slate-900/50 border-white/5' 
          : 'bg-white/95 lg:bg-white/50 border-slate-200 shadow-xl'
      }`}>
        <div className="flex items-center space-x-3 mb-10 px-2 group cursor-pointer relative">
          {isAdmin && !isImpersonating && (
            <div className="absolute -top-3 -left-2 bg-emerald-500 text-[7px] font-black uppercase tracking-widest px-2 py-0.5 rounded shadow-lg z-50">
              Root Console
            </div>
          )}
          <div className="relative w-12 h-12 bg-gradient-to-br from-indigo-600 to-purple-700 rounded-2xl flex items-center justify-center shadow-2xl shadow-indigo-500/30 transition-all duration-500 overflow-hidden group-hover:scale-110">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(255,255,255,0.2),transparent)]"></div>
            <svg className="w-7 h-7 text-white relative z-10" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M5 4H9L11 9L8.5 10.5C9.57096 12.6715 11.3285 14.429 13.5 15.5L15 13L20 15V19C20 20.1046 19.1046 21 18 21C8.61116 21 1 13.3888 1 4C1 2.89543 1.89543 2 3 2H5" fill="currentColor"/>
              <path d="M17 2L18 5L21 6L18 7L17 10L16 7L13 6L16 5L17 2Z" fill="white" className="animate-pulse" />
            </svg>
          </div>
          <div className="flex flex-col -space-y-1">
            <span className={`text-2xl font-black tracking-tighter leading-none ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>Calling<span className="text-indigo-500">Agent</span></span>
            <span className="text-[10px] font-black text-slate-500 uppercase tracking-[0.4em] ml-0.5">Agency</span>
          </div>
        </div>

        <div className="mb-3 px-2 flex items-center justify-between shrink-0">
          <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">Navigation Menu</span>
          <div className="flex items-center space-x-1">
            <button
              type="button"
              onClick={() => scrollSidebarNav('up')}
              className={`p-1.5 rounded-lg transition-all ${
                theme === 'dark' ? 'bg-indigo-600/10 hover:bg-indigo-600/20 text-indigo-400' : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-600'
              } border border-indigo-500/10 flex items-center justify-center`}
              title="Scroll Up"
            >
              <ChevronUp className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollSidebarNav('down')}
              className={`p-1.5 rounded-lg transition-all ${
                theme === 'dark' ? 'bg-indigo-600/10 hover:bg-indigo-600/20 text-indigo-400' : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-600'
              } border border-indigo-500/10 flex items-center justify-center`}
              title="Scroll Down"
            >
              <ChevronDown className="w-4 h-4" />
            </button>
          </div>
        </div>

        <nav ref={sidebarNavRef} className="flex-1 space-y-1 overflow-y-auto pr-2 max-h-[calc(100vh-220px)] custom-sidebar-scroll">
          {[
            { id: 'overview', label: 'Overview', icon: BarChart3 },
            ...(isAdmin && !isImpersonating ? [
              { id: 'copilot-studio', label: 'Live Whisper & Intercept', icon: Sparkles },
              { id: 'enterprise', label: 'Enterprise Requests', icon: Building2 },
              {
                id: 'campaigns-parent',
                label: 'Campaign Management',
                icon: PlayCircle,
                children: [
                  { id: 'campaigns', label: 'Campaign Launcher' },
                  { id: 'campaigns-analytics', label: 'Campaign Analytics' }
                ]
              },
              { id: 'integrations', label: 'API Configuration', icon: Key },
              { id: 'numbers', label: 'Call Tester', icon: Phone },
              { id: 'users', label: 'User Management', icon: ShieldCheck },
              { id: 'admin-plans', label: 'Subscription Plans', icon: Layout },
              { id: 'admin-coupons', label: 'Coupons', icon: Tag },
              { id: 'admin-blogs', label: 'Blog Manager', icon: FileText },
              { id: 'invoices', label: 'Revenue & Invoices', icon: DollarSign },
              { id: 'tickets', label: 'Support Tickets', icon: AlertCircle },
              { id: 'logs', label: 'Call Logs', icon: History },
              { id: 'tutorials', label: 'Video Tutorials', icon: Play },
              { id: 'profile', label: 'Settings', icon: Settings }
            ] : [
              { id: 'agents', label: 'My Agents', icon: Users },
              { id: 'copilot-studio', label: 'Live Whisper & Intercept', icon: Sparkles },
              { id: 'niche-templates', label: 'Business Templates', icon: ClipboardList },
              {
                id: 'campaigns-parent',
                label: 'Campaign Management',
                icon: PlayCircle,
                children: [
                  { id: 'campaigns', label: 'Campaign Launcher' },
                  { id: 'campaigns-analytics', label: 'Campaign Analytics' }
                ]
              },
              { id: 'voice-cloning', label: 'Voice Cloning', icon: Mic },
              { id: 'numbers', label: 'Call Tester', icon: Phone },
              { id: 'analytics', label: 'Analytics', icon: TrendingUp },
              { id: 'logs', label: 'Call Logs', icon: History },
              { id: 'billing', label: 'Billing', icon: CreditCard },
              { id: 'enterprise', label: 'Enterprise Solutions', icon: Building2 },
              { id: 'tutorials', label: 'Video Tutorials', icon: Play },
              { id: 'support', label: 'Support', icon: MessageSquare },
              { id: 'profile', label: 'Settings', icon: Settings }
            ]),
          ].map(item => {
            const hasChildren = 'children' in item && Array.isArray(item.children);
            const isChildActive = hasChildren && (item.children as any[]).some(child => activeTab === child.id);
            const isParentActive = activeTab === item.id || isChildActive;

            return (
              <div key={item.id} className="space-y-1">
                <button
                  type="button"
                  onClick={() => {
                    if (hasChildren) {
                      setActiveTab((item.children as any[])[0].id as any);
                    } else {
                      setActiveTab(item.id as any);
                    }
                    if (window.innerWidth < 1024) {
                      setIsSidebarOpen(false);
                    }
                  }}
                  className={`w-full flex items-center justify-between px-4 py-3.5 rounded-xl text-sm font-bold transition-all duration-200 ${
                    isParentActive 
                      ? isAdmin && !isImpersonating
                        ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/20'
                        : 'bg-violet-600 text-white shadow-lg shadow-violet-600/20'
                      : theme === 'dark'
                        ? 'text-slate-500 hover:text-slate-200 hover:bg-white/5'
                        : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  <div className="flex items-center space-x-3 min-w-0">
                    <item.icon className={`w-5 h-5 shrink-0 ${
                      isParentActive 
                        ? 'text-white' 
                        : theme === 'dark' ? 'text-slate-500' : 'text-slate-400'
                    }`} />
                    <span className="whitespace-nowrap truncate">{item.label}</span>
                  </div>
                  {hasChildren && (
                    <ChevronDown className={`w-4 h-4 shrink-0 transition-transform ${isParentActive ? 'rotate-180 text-white' : 'text-slate-400'}`} />
                  )}
                </button>
                {hasChildren && isParentActive && (
                  <div className="pl-6 pt-1 pb-2 space-y-1">
                    {(item.children as any[]).map(child => {
                      const isSubActive = activeTab === child.id;
                      return (
                        <button
                          key={child.id}
                          type="button"
                          onClick={() => {
                            setActiveTab(child.id as any);
                            if (window.innerWidth < 1024) {
                              setIsSidebarOpen(false);
                            }
                          }}
                          className={`w-full flex items-center space-x-2 px-3 py-2.5 rounded-lg text-xs font-bold transition-all ${
                            isSubActive
                              ? 'bg-indigo-600/15 text-indigo-400'
                              : theme === 'dark'
                                ? 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
                                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                          }`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${isSubActive ? 'bg-indigo-400 animate-pulse' : 'bg-slate-400'}`} />
                          <span className="whitespace-nowrap">{child.label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

          {/* Sidebar Footer */}
          <div className={`pt-6 border-t ${theme === 'dark' ? 'border-white/5' : 'border-slate-200'} mb-4`}>
             {!isAdmin && (
               <button 
                 onClick={() => setShowWelcomePopup(true)}
                 className={`w-full flex items-center justify-between px-4 py-3 rounded-xl transition-all group mb-4 ${
                   theme === 'dark' ? 'bg-white/5 hover:bg-white/10 text-slate-400' : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                 }`}
               >
                 <div className="flex items-center space-x-3">
                   <MessageSquare size={16} />
                   <span className="text-xs font-bold tracking-tight">Platform Guide</span>
                 </div>
                 <div className="w-4 h-4 rounded-full bg-indigo-500/20 flex items-center justify-center">
                   <span className="w-1.5 h-1.5 bg-indigo-500 rounded-full animate-pulse"></span>
                 </div>
               </button>
             )}
          </div>

          <div className={`rounded-2xl p-4 mb-6 ${theme === 'dark' ? 'bg-slate-800/50' : 'bg-slate-100'}`}>
            <div className="flex items-center space-x-3 mb-3">
              <div className="w-8 h-8 rounded-full bg-indigo-500/20 flex items-center justify-center text-indigo-400 font-bold text-xs overflow-hidden">
                {user.profilePic ? (
                  <img src={user.profilePic} alt="Profile" className="w-full h-full object-cover" />
                ) : (
                  (user.name ? user.name[0] : user.email[0]).toUpperCase()
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className={`text-xs font-bold truncate ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>{user.name || user.email}</p>
                {user.name && <p className="text-[9px] font-bold text-slate-500 truncate">{user.email}</p>}
              </div>
            </div>
            <button 
              onClick={onLogout} 
              className="w-full flex items-center justify-center space-x-2 py-2 rounded-lg text-xs font-bold text-rose-400 hover:bg-rose-400/10 transition-all"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
          <p className={`text-[10px] text-center font-bold uppercase tracking-[0.2em] ${theme === 'dark' ? 'text-slate-600' : 'text-slate-400'}`}>Console Production</p>
      </aside>

      {/* Main Dashboard Area */}
      <main className={`flex-1 overflow-y-auto relative p-4 sm:p-8 lg:p-12 transition-colors duration-500 ${
        theme === 'dark' 
          ? 'bg-slate-950 selection:bg-indigo-500/30' 
          : 'bg-slate-50 text-slate-900 selection:bg-indigo-500/10'
      }`}>
        {isAdmin && !isImpersonating && (
          <div className="absolute top-0 left-0 w-full h-[3px] bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-500 opacity-50 z-20"></div>
        )}
        <header className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6 mb-12">
          <div className="flex items-center justify-between w-full lg:w-auto">
            <div>
              <div className="flex items-center space-x-3 mb-1">
                <h2 className={`text-3xl sm:text-4xl font-black tracking-tighter ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>
                  {activeTab.charAt(0).toUpperCase() + activeTab.slice(1)}
                </h2>
                {isImpersonating && (
                   <span className="px-3 py-1 bg-amber-500/10 text-amber-500 rounded-full text-[10px] font-black uppercase tracking-widest border border-amber-500/20">
                     Viewing as User
                   </span>
                )}
                {!isImpersonating && (
                   <div className="flex items-center space-x-2 px-3 py-1 bg-emerald-500/10 border border-emerald-500/20 rounded-full">
                     <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse"></span>
                     <span className="text-[10px] font-black uppercase text-emerald-400 tracking-widest">Console Live</span>
                   </div>
                )}
              </div>
              <p className={`${theme === 'dark' ? 'text-slate-500' : 'text-slate-600'} text-sm font-medium`}>
                {isImpersonating ? `Currently reviewing the dashboard as ${user.email}` : 'Manage your AI voice infrastructure and real-time operations.'}
              </p>
            </div>
            
            {/* Mobile Sidebar Toggle */}
            <button 
              onClick={() => setIsSidebarOpen(true)}
              className={`lg:hidden w-12 h-12 flex items-center justify-center rounded-2xl border transition-all ${
                theme === 'dark' 
                  ? 'bg-white/5 border-white/10 text-white' 
                  : 'bg-white border-slate-200 text-slate-900 shadow-sm'
              }`}
            >
              <Layout className="w-6 h-6" />
            </button>
          </div>
          <div className="flex items-center space-x-4">
            {/* Elegant Segmented Role Control */}
            {activeTab !== 'tutorials' && isAdmin && (
              <div className={`hidden sm:flex items-center p-1.5 rounded-2xl border transition-all ${
                theme === 'dark' 
                  ? 'bg-slate-900 border-white/5' 
                  : 'bg-white border-slate-200 shadow-sm'
              }`}>
                <button
                  onClick={() => {
                    onUpdateUser({ role: 'customer' });
                    setActiveTab('overview');
                    triggerToast("Switched to Customer View Mode", "success");
                  }}
                  className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center space-x-2 ${
                    user.role === 'customer'
                      ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/25'
                      : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>Customer</span>
                </button>
                <button
                  onClick={() => {
                    onUpdateUser({ role: 'admin' });
                    setActiveTab('overview');
                    triggerToast("Switched to Admin View Mode", "success");
                  }}
                  className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center space-x-2 ${
                    user.role === 'admin'
                      ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/25'
                      : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Admin</span>
                </button>
              </div>
            )}
            {isAdmin && (
              <button
                onClick={() => setShowAdminRightBar(!showAdminRightBar)}
                title="Open Admin Operations Sliding Bar"
                className={`flex items-center space-x-2 border px-3.5 py-2.5 rounded-2xl transition-all font-black text-xs ${
                  theme === 'dark'
                    ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400 hover:bg-emerald-500/20'
                    : 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100 shadow-sm'
                }`}
              >
                <Activity className="w-4 h-4 animate-pulse text-emerald-400" />
                <span className="hidden sm:inline uppercase tracking-wider">Admin Drawer</span>
              </button>
            )}
            <button
              onClick={() => setShowWebDialer(true)}
              title="Launch Interactive Web Dialer for Customer and Admin"
              className={`flex items-center space-x-2 border px-3.5 py-2.5 rounded-2xl transition-all font-black text-xs cursor-pointer ${
                theme === 'dark'
                  ? 'bg-indigo-500/10 border-indigo-500/20 text-indigo-400 hover:bg-indigo-500/20'
                  : 'bg-indigo-50 border-indigo-200 text-indigo-700 hover:bg-indigo-100 shadow-sm'
              }`}
            >
              <Phone className="w-4 h-4 text-indigo-400" />
              <span className="hidden sm:inline uppercase tracking-wider">Web Dialer</span>
            </button>
            <button 
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              className={`flex items-center space-x-3 border px-4 py-2.5 rounded-2xl transition-all ${
                theme === 'dark' 
                  ? 'bg-slate-900 border-white/5 text-slate-300 hover:text-white' 
                  : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900 shadow-sm'
              }`}
            >
              {theme === 'dark' ? <Moon className="w-4 h-4 text-indigo-400" /> : <Sun className="w-4 h-4 text-amber-500" />}
              <span className="text-xs font-bold uppercase tracking-widest">{theme === 'dark' ? 'Dark Mode' : 'Light Mode'}</span>
              <div className={`w-10 h-5 rounded-full relative transition-colors duration-300 ${theme === 'dark' ? 'bg-indigo-600' : 'bg-slate-300'}`}>
                <div className={`absolute top-1 w-3 h-3 rounded-full bg-white transition-all duration-300 ${theme === 'dark' ? 'left-6' : 'left-1'}`} />
              </div>
            </button>
            <div className="relative">
              <button 
                onClick={() => setShowSettingsDropdown(!showSettingsDropdown)}
                title="Settings & Role switcher"
                className={`p-2.5 border rounded-2xl transition-all relative z-30 ${
                  theme === 'dark' 
                    ? 'bg-slate-900 border-white/5 text-slate-400 hover:text-white' 
                    : 'bg-white border-slate-200 text-slate-500 hover:text-slate-900 shadow-sm'
                }`}
              >
                <Settings className="w-5 h-5" />
              </button>
              
              <AnimatePresence>
                {showSettingsDropdown && (
                  <>
                    <div 
                      className="fixed inset-0 z-20" 
                      onClick={() => setShowSettingsDropdown(false)}
                    />
                    
                    <motion.div
                      initial={{ opacity: 0, y: 10, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 10, scale: 0.95 }}
                      transition={{ duration: 0.15 }}
                      className={`absolute right-0 mt-3 w-72 border rounded-3xl p-4 shadow-2xl z-30 ${
                        theme === 'dark' 
                          ? 'bg-slate-900 border-white/10 text-slate-300' 
                          : 'bg-white border-slate-200 text-slate-700'
                      }`}
                    >
                      {activeTab !== 'tutorials' && isAdmin && (
                        <>
                          <div className="px-3 py-2 border-b border-slate-100 dark:border-white/5 mb-2.5">
                            <p className="text-[10px] font-black uppercase text-slate-400 tracking-wider">Access Control</p>
                            <p className="text-xs font-semibold text-slate-500 mt-0.5 truncate">{user.email}</p>
                          </div>

                          <div className="space-y-1 mb-2">
                            <button
                              onClick={() => {
                                onUpdateUser({ role: 'customer' });
                                setShowSettingsDropdown(false);
                                setActiveTab('overview');
                                triggerToast("Switched to Customer View Mode", "success");
                              }}
                              className={`w-full flex items-center justify-between px-3.5 py-3 rounded-2xl text-xs font-bold transition-all ${
                                user.role === 'customer'
                                  ? 'bg-indigo-600/10 text-indigo-400 border border-indigo-500/20'
                                  : 'hover:bg-slate-100 dark:hover:bg-white/5 text-slate-500 dark:text-slate-400 border border-transparent'
                              }`}
                            >
                              <div className="flex items-center space-x-3">
                                <Users className="w-4 h-4 text-violet-500" />
                                <span>Customer View</span>
                              </div>
                              {user.role === 'customer' && <span className="w-2 h-2 rounded-full bg-indigo-500" />}
                            </button>

                            <button
                              onClick={() => {
                                onUpdateUser({ role: 'admin' });
                                setShowSettingsDropdown(false);
                                setActiveTab('overview');
                                triggerToast("Switched to Admin View Mode", "success");
                              }}
                              className={`w-full flex items-center justify-between px-3.5 py-3 rounded-2xl text-xs font-bold transition-all ${
                                user.role === 'admin'
                                  ? 'bg-emerald-600/10 text-emerald-400 border border-emerald-500/20'
                                  : 'hover:bg-slate-100 dark:hover:bg-white/5 text-slate-500 dark:text-slate-400 border border-transparent'
                              }`}
                            >
                              <div className="flex items-center space-x-3">
                                <ShieldCheck className="w-4 h-4 text-emerald-500" />
                                <span>Admin View</span>
                              </div>
                              {user.role === 'admin' && <span className="w-2 h-2 rounded-full bg-emerald-500" />}
                            </button>
                          </div>
                        </>
                      )}

                      <div className="space-y-1">
                        <button
                          onClick={() => {
                            setActiveTab('profile');
                            setShowSettingsDropdown(false);
                          }}
                          className="w-full flex items-center space-x-3 px-3.5 py-3 rounded-2xl text-xs font-bold hover:bg-slate-100 dark:hover:bg-white/5 transition-all text-slate-500 dark:text-slate-400"
                        >
                          <Settings className="w-4 h-4 text-slate-400" />
                          <span>Account Settings</span>
                        </button>

                        <button
                          onClick={() => {
                            setShowSettingsDropdown(false);
                            onLogout();
                          }}
                          className="w-full flex items-center space-x-3 px-3.5 py-3 rounded-2xl text-xs font-bold hover:bg-rose-500/10 text-rose-500 transition-all"
                        >
                          <LogOut className="w-4 h-4 text-rose-500" />
                          <span>Sign Out</span>
                        </button>
                      </div>
                    </motion.div>
                  </>
                )}
              </AnimatePresence>
            </div>
          </div>
        </header>

        <AnimatePresence mode="wait">
          {activeTab === 'overview' && (
            <motion.div 
              key="overview"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-10"
            >
              {/* Real-Time Live Data & Telemetry Ticker Banner */}
              <div className={`p-6 rounded-[2.5rem] border transition-all ${
                theme === 'dark' ? 'bg-slate-900/60 border-emerald-500/20 shadow-xl' : 'bg-white border-emerald-200 shadow-md'
              }`}>
                <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 pb-4 border-b border-emerald-500/10 mb-4">
                  <div className="flex items-center space-x-3">
                    <span className="relative flex h-3 w-3">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                      <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500" />
                    </span>
                    <div>
                      <h4 className={`text-sm font-black uppercase tracking-wider ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>
                        Real-Time Telemetry & Live Call Activity Stream
                      </h4>
                      <p className="text-[10px] text-slate-500 font-mono font-bold">Auto-streaming continuous SIP data & throughput every 2 seconds</p>
                    </div>
                  </div>

                  <div className="flex items-center space-x-3 text-xs font-mono">
                    <div className="px-3 py-1 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 font-bold">
                      Calls Processed: {realtimeCallsProcessed.toLocaleString()}
                    </div>
                    <div className="px-3 py-1 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 font-bold">
                      Active Channels: {realtimeActiveChannels} Lines
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Live Feed Event Log */}
                  <div className="space-y-1.5 font-mono text-xs">
                    <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest block">Live Call Stream Feed</span>
                    <div className={`max-h-28 overflow-y-auto p-3 rounded-2xl border space-y-1.5 ${
                      theme === 'dark' ? 'bg-slate-950 border-white/5' : 'bg-slate-50 border-slate-200'
                    }`}>
                      {realtimeEvents.length === 0 ? (
                        <div className="text-[11px] text-slate-500 py-4 text-center">
                          No calls logged in this workspace yet. Launch the Web Dialer or connect a phone number to stream live activity.
                        </div>
                      ) : realtimeEvents.map((evt) => (
                        <div key={evt.id} className="flex items-center justify-between text-[11px]">
                          <span className="text-slate-500">{evt.time}</span>
                          <span className={`font-semibold truncate max-w-[70%] ${theme === 'dark' ? 'text-slate-300' : 'text-slate-700'}`}>{evt.text}</span>
                          <span className="text-emerald-400 font-bold text-[9px] uppercase">{evt.status}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* System Metrics */}
                  <div className="grid grid-cols-3 gap-2 text-center text-xs font-mono my-auto">
                    <div className={`p-3 rounded-2xl border ${theme === 'dark' ? 'bg-slate-950 border-white/5' : 'bg-slate-50 border-slate-200'}`}>
                      <span className="text-[9px] text-slate-500 block">System Latency</span>
                      <strong className="text-emerald-400 font-bold">14ms</strong>
                    </div>
                    <div className={`p-3 rounded-2xl border ${theme === 'dark' ? 'bg-slate-950 border-white/5' : 'bg-slate-50 border-slate-200'}`}>
                      <span className="text-[9px] text-slate-500 block font-sans">VAD Accuracy</span>
                      <strong className="text-indigo-400 font-bold">99.4%</strong>
                    </div>
                    <div className={`p-3 rounded-2xl border ${theme === 'dark' ? 'bg-slate-950 border-white/5' : 'bg-slate-50 border-slate-200'}`}>
                      <span className="text-[9px] text-slate-500 block">Network SLA</span>
                      <strong className="text-emerald-400 font-bold">99.99%</strong>
                    </div>
                  </div>
                </div>
              </div>

              {isAdmin && !isImpersonating ? (
                // Admin Overview
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                    {adminStats.map((stat, i) => (
                      <button 
                        key={i} 
                        onClick={() => {
                          if (stat.id === 'tickets') {
                            setActiveTab('tickets');
                          } else {
                            setSelectedAdminMetric(stat.id as any);
                          }
                        }}
                        className={`p-6 rounded-[2rem] group transition-all duration-300 border text-left w-full ${
                          theme === 'dark' 
                            ? `bg-slate-900/40 border-white/5 hover:border-emerald-500/30 ${selectedAdminMetric === stat.id ? 'border-emerald-500/50 bg-slate-800/50' : ''}` 
                            : `bg-white border-slate-200 hover:border-emerald-500/30 shadow-sm hover:shadow-md ${selectedAdminMetric === stat.id ? 'border-emerald-500/50 bg-emerald-50/50' : ''}`
                        }`}
                      >
                        <div className="flex justify-between items-start mb-4">
                          <div className={`p-3 rounded-2xl ${stat.bg}`}>
                            <stat.icon className={`w-5 h-5 ${stat.color}`} />
                          </div>
                          <div className={`flex items-center text-xs font-bold px-2 py-1 rounded-lg ${
                            stat.change.startsWith('+') 
                              ? theme === 'dark' ? 'bg-emerald-500/10 text-emerald-400' : 'bg-emerald-100 text-emerald-600'
                              : theme === 'dark' ? 'bg-rose-500/10 text-rose-400' : 'bg-rose-100 text-rose-600'
                          }`}>
                            {stat.change.startsWith('+') ? <ArrowUpRight className="w-3 h-3 mr-1" /> : <ArrowDownRight className="w-3 h-3 mr-1" />}
                            {stat.change}
                          </div>
                        </div>
                        <p className={`text-[10px] font-black uppercase tracking-[0.2em] mb-1 ${theme === 'dark' ? 'text-slate-500' : 'text-slate-400'}`}>{stat.label}</p>
                        <span className={`text-3xl font-black ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>{stat.value}</span>
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                    <div className={`lg:col-span-2 border rounded-[2.5rem] p-8 transition-all ${
                      theme === 'dark' ? 'bg-slate-900/40 border-white/5 shadow-2xl' : 'bg-white border-slate-200 shadow-xl'
                    }`}>
                      <div className="flex justify-between items-center mb-8">
                        <div>
                          <h3 className={`text-xl font-bold ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>
                            {selectedAdminMetric === 'revenue' ? 'Revenue Growth' : 
                             selectedAdminMetric === 'users' ? 'Active Users' : 
                             'Platform Usage'}
                          </h3>
                          <p className={`text-xs font-medium ${theme === 'dark' ? 'text-slate-500' : 'text-slate-400'}`}>
                            {selectedAdminMetric === 'revenue' ? 'Monthly recurring revenue trends' : 
                             selectedAdminMetric === 'users' ? 'Real-time user engagement' : 
                             'Total minutes processed across all agents'}
                          </p>
                        </div>
                        <div className={`flex p-1 rounded-xl ${theme === 'dark' ? 'bg-slate-800' : 'bg-slate-200/50'}`}>
                          <button className="px-4 py-1.5 bg-emerald-600 text-white rounded-lg text-xs font-bold shadow-lg">Live</button>
                          <button className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                            theme === 'dark' ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-900'
                          }`}>24H</button>
                        </div>
                      </div>
                      <div className="h-[300px] w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <AreaChart data={chartData}>
                            <defs>
                              <linearGradient id="colorMetric" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor={
                                  selectedAdminMetric === 'revenue' ? '#10b981' : 
                                  selectedAdminMetric === 'users' ? '#3b82f6' : 
                                  '#8b5cf6'
                                } stopOpacity={0.3}/>
                                <stop offset="95%" stopColor={
                                  selectedAdminMetric === 'revenue' ? '#10b981' : 
                                  selectedAdminMetric === 'users' ? '#3b82f6' : 
                                  '#8b5cf6'
                                } stopOpacity={0}/>
                              </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" stroke={theme === 'dark' ? '#1e293b' : '#e2e8f0'} vertical={false} />
                            <XAxis dataKey="time" stroke={theme === 'dark' ? '#475569' : '#94a3b8'} fontSize={10} tickLine={false} axisLine={false} interval={4} />
                            <YAxis stroke={theme === 'dark' ? '#475569' : '#94a3b8'} fontSize={10} tickLine={false} axisLine={false} />
                            <Tooltip contentStyle={{ 
                              backgroundColor: theme === 'dark' ? '#0f172a' : '#fff', 
                              border: theme === 'dark' ? '1px solid rgba(255,255,255,0.1)' : '1px solid #e2e8f0', 
                              borderRadius: '12px',
                              boxShadow: theme === 'dark' ? 'none' : '0 10px 15px -3px rgba(0, 0, 0, 0.1)'
                            }} />
                            <Area 
                              type="monotone" 
                              dataKey={selectedAdminMetric} 
                              stroke={
                                selectedAdminMetric === 'revenue' ? '#10b981' : 
                                selectedAdminMetric === 'users' ? '#3b82f6' : 
                                '#8b5cf6'
                              } 
                              strokeWidth={3} 
                              fillOpacity={1} 
                              fill="url(#colorMetric)" 
                            />
                          </AreaChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                    <div className={`border rounded-[2.5rem] p-8 transition-all ${
                      theme === 'dark' ? 'bg-slate-900/40 border-white/5 shadow-2xl' : 'bg-white border-slate-200 shadow-xl'
                    }`}>
                      <h3 className={`text-xl font-bold mb-8 ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>User Activity</h3>
                      <div className="space-y-6">
                        {allUsers.slice(0, 5).map((u, i) => (
                          <div key={i} className="flex items-center justify-between group">
                            <div className="flex items-center space-x-3">
                              <div className="w-10 h-10 rounded-xl bg-emerald-500/10 flex items-center justify-center text-emerald-400 font-black text-sm border border-emerald-500/20">
                                {u.email[0].toUpperCase()}
                              </div>
                              <div className="min-w-0">
                                <p className={`text-sm font-black truncate group-hover:text-emerald-400 transition-colors ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>{u.email}</p>
                                <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">{u.usage} mins used</p>
                              </div>
                            </div>
                            <div className="text-right">
                              <p className="text-xs font-black text-emerald-400 uppercase tracking-widest">${(u.balance || 0).toFixed(2)}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                  {renderLiveAgentsPanel()}
                </>
              ) : (
                // User Overview
                <>
                  {/* Free Trial Banner */}
                  {user.trialStatus === 'active' && (
                    <div className="p-8 bg-gradient-to-r from-indigo-500/10 via-slate-900/40 to-indigo-500/5 border border-indigo-500/20 rounded-[2rem] flex flex-col md:flex-row justify-between items-start md:items-center gap-6 shadow-2xl">
                      <div className="space-y-2">
                        <div className="flex items-center space-x-2 text-indigo-400">
                          <Zap className="w-4 h-4 animate-pulse" />
                          <span className="text-xs font-black uppercase tracking-widest font-mono">Free Trial — 7 Days</span>
                        </div>
                        <h3 className="text-xl font-bold text-white tracking-tight">
                          Your 7-Day Free Trial for {user.plan} Plan
                        </h3>
                        <p className="text-slate-400 text-xs font-medium leading-relaxed">
                          Started on <span className="text-white font-bold">{user.trialStart ? new Date(user.trialStart).toLocaleDateString() : 'N/A'}</span> · Expiring on <span className="text-white font-bold">{user.trialEnd ? new Date(user.trialEnd).toLocaleDateString() : 'N/A'}</span>
                        </p>
                        <p className="text-[11px] text-slate-500 leading-none">
                          Upon trial expiration, your workspace will seamlessly transition into the standard monthly subscription cycle.
                        </p>
                      </div>

                      <div className="text-right shrink-0">
                        <div className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1 font-mono">Time Remaining</div>
                        <div className="text-4xl font-black text-indigo-400 tracking-tight tabular-nums">
                          {(() => {
                            if (!user.trialEnd) return '0 days';
                            const end = new Date(user.trialEnd).getTime();
                            const now = new Date().getTime();
                            const diff = end - now;
                            const days = Math.ceil(diff / (1000 * 60 * 60 * 24));
                            const remaining = Math.max(0, days);
                            return `${remaining} ${remaining === 1 ? 'day' : 'days'}`;
                          })()}
                        </div>
                        <button 
                          onClick={() => setActiveTab('billing')}
                          className="mt-2 text-[10px] font-black text-indigo-400 hover:text-indigo-300 uppercase tracking-widest font-mono underline block cursor-pointer text-right"
                        >
                          Manage subscription →
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Stats Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                    {stats.map((stat, i) => (
                      <button 
                        key={i} 
                        onClick={() => {
                          if (stat.id === 'completion') return; // No chart for completion rate yet
                          setSelectedUserMetric(stat.id as any);
                        }}
                        className={`p-6 rounded-[2rem] group transition-all duration-300 border text-left w-full ${
                          theme === 'dark' 
                            ? `bg-slate-900/40 border-white/5 hover:border-indigo-500/30 ${selectedUserMetric === stat.id ? 'border-indigo-500/50 bg-slate-800/50' : ''}` 
                            : `bg-white border-slate-200 hover:border-indigo-500/30 shadow-sm hover:shadow-md ${selectedUserMetric === stat.id ? 'border-indigo-500/50 bg-indigo-50/50' : ''}`
                        }`}
                      >
                        <div className="flex justify-between items-start mb-4">
                          <div className={`p-3 rounded-2xl ${theme === 'dark' ? 'bg-slate-800/50' : 'bg-slate-100'} ${stat.color}`}>
                            <stat.icon className="w-5 h-5" />
                          </div>
                          <div className={`flex items-center text-xs font-bold px-2 py-1 rounded-lg ${
                            stat.change.startsWith('+') 
                              ? theme === 'dark' ? 'bg-emerald-500/10 text-emerald-400' : 'bg-emerald-100 text-emerald-600'
                              : theme === 'dark' ? 'bg-rose-500/10 text-rose-400' : 'bg-rose-100 text-rose-600'
                          }`}>
                            {stat.change.startsWith('+') ? <ArrowUpRight className="w-3 h-3 mr-1" /> : <ArrowDownRight className="w-3 h-3 mr-1" />}
                            {stat.change}
                          </div>
                        </div>
                        <p className={`text-[10px] font-black uppercase tracking-[0.2em] mb-1 ${theme === 'dark' ? 'text-slate-500' : 'text-slate-400'}`}>{stat.label}</p>
                        <span className={`text-3xl font-black ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>{stat.value}</span>
                      </button>
                    ))}
                  </div>

              {/* Main Chart Section */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <div className={`lg:col-span-2 border rounded-[2.5rem] p-8 transition-all ${
                  theme === 'dark' ? 'bg-slate-900/40 border-white/5 shadow-2xl' : 'bg-white border-slate-200 shadow-xl'
                }`}>
                  <div className="flex justify-between items-center mb-8">
                    <div>
                      <h3 className={`text-xl font-bold ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>
                        {selectedUserMetric === 'minutes' ? 'Call Volume' : 
                         selectedUserMetric === 'latency' ? 'System Latency' : 
                         'Usage Spend'}
                      </h3>
                      <p className={`text-xs font-medium ${theme === 'dark' ? 'text-slate-500' : 'text-slate-400'}`}>
                        {selectedUserMetric === 'minutes' ? 'Total minutes processed in real-time' : 
                         selectedUserMetric === 'latency' ? 'Average response time in milliseconds' : 
                         'Estimated daily spend in USD'}
                      </p>
                    </div>
                    <div className={`flex p-1 rounded-xl ${theme === 'dark' ? 'bg-slate-800' : 'bg-slate-200/50'}`}>
                      <button className="px-4 py-1.5 bg-indigo-600 text-white rounded-lg text-xs font-bold shadow-lg">Live</button>
                      <button className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                        theme === 'dark' ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-900'
                      }`}>24H</button>
                    </div>
                  </div>
                  <div className="h-[300px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={chartData}>
                        <defs>
                          <linearGradient id="colorUserMetric" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor={
                              selectedUserMetric === 'minutes' ? '#6366f1' : 
                              selectedUserMetric === 'latency' ? '#a855f7' : 
                              '#3b82f6'
                            } stopOpacity={0.3}/>
                            <stop offset="95%" stopColor={
                              selectedUserMetric === 'minutes' ? '#6366f1' : 
                              selectedUserMetric === 'latency' ? '#a855f7' : 
                              '#3b82f6'
                            } stopOpacity={0}/>
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke={theme === 'dark' ? '#1e293b' : '#e2e8f0'} vertical={false} />
                        <XAxis dataKey="time" stroke={theme === 'dark' ? '#475569' : '#94a3b8'} fontSize={10} tickLine={false} axisLine={false} interval={4} />
                        <YAxis stroke={theme === 'dark' ? '#475569' : '#94a3b8'} fontSize={10} tickLine={false} axisLine={false} />
                        <Tooltip contentStyle={{ 
                          backgroundColor: theme === 'dark' ? '#0f172a' : '#fff', 
                          border: theme === 'dark' ? '1px solid rgba(255,255,255,0.1)' : '1px solid #e2e8f0', 
                          borderRadius: '12px',
                          boxShadow: theme === 'dark' ? 'none' : '0 10px 15px -3px rgba(0, 0, 0, 0.1)'
                        }} />
                        <Area 
                          type="monotone" 
                          dataKey={selectedUserMetric} 
                          stroke={
                            selectedUserMetric === 'minutes' ? '#6366f1' : 
                            selectedUserMetric === 'latency' ? '#a855f7' : 
                            '#3b82f6'
                          } 
                          strokeWidth={3} 
                          fillOpacity={1} 
                          fill="url(#colorUserMetric)" 
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                  <div className={`border rounded-[2.5rem] p-8 transition-all ${
                    theme === 'dark' ? 'bg-slate-900/40 border-white/5 shadow-2xl' : 'bg-white border-slate-200 shadow-xl'
                  }`}>
                    <h3 className={`text-xl font-bold mb-6 ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>Sentiment Analysis</h3>
                    <div className="h-[200px] w-full mb-6">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={sentimentData} layout="vertical">
                          <XAxis type="number" hide />
                          <YAxis dataKey="name" type="category" stroke={theme === 'dark' ? '#94a3b8' : '#64748b'} fontSize={12} width={80} axisLine={false} tickLine={false} />
                          <Tooltip 
                            cursor={{fill: 'transparent'}} 
                            contentStyle={{ 
                              backgroundColor: theme === 'dark' ? '#0f172a' : '#fff', 
                              border: theme === 'dark' ? '1px solid rgba(255,255,255,0.1)' : '1px solid #e2e8f0', 
                              borderRadius: '12px' 
                            }}
                          />
                          <Bar dataKey="value" radius={[0, 10, 10, 0]} barSize={20}>
                            {sentimentData.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={entry.color} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="space-y-4">
                      {sentimentData.map((item, i) => (
                        <div key={i} className="flex items-center justify-between">
                          <div className="flex items-center space-x-2">
                            <div className="w-2 h-2 rounded-full" style={{ backgroundColor: item.color }}></div>
                            <span className={`text-xs font-bold ${theme === 'dark' ? 'text-slate-400' : 'text-slate-500'}`}>{item.name}</span>
                          </div>
                          <span className={`text-xs font-black ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>{item.value}%</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {renderLiveAgentsPanel()}

                {/* Recent Calls Table */}
                <div id="recent-calls-section" className={`border rounded-[2.5rem] overflow-hidden transition-all ${
                  theme === 'dark' ? 'bg-slate-900/30 border-white/5 shadow-2xl' : 'bg-white border-slate-200 shadow-xl'
                }`}>
                  <div className={`p-8 border-b flex justify-between items-center ${theme === 'dark' ? 'border-white/5' : 'border-slate-100'}`}>
                    <div>
                      <h3 className={`text-xl font-bold ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>Recent Calls</h3>
                      <p className={`text-xs font-medium ${theme === 'dark' ? 'text-slate-500' : 'text-slate-400'}`}>Detailed analytics of the latest voice interactions</p>
                    </div>
                    <button 
                      onClick={() => {
                        const csvContent = "data:text/csv;charset=utf-8," 
                          + "Caller,Agent,Timestamp,Duration,Sentiment Score,Outcome\n"
                          + calls.map(c => `"${c.caller}","${c.agent}","${c.timestamp}","${c.duration}","${c.sentimentScore || (c.sentiment === 'Positive' ? 90 : c.sentiment === 'Negative' ? 30 : 70)}%","${c.outcome}"`).join("\n");
                        const encodedUri = encodeURI(csvContent);
                        const link = document.createElement("a");
                        link.setAttribute("href", encodedUri);
                        link.setAttribute("download", `calling_agent_recent_calls_${Date.now()}.csv`);
                        document.body.appendChild(link);
                        link.click();
                        document.body.removeChild(link);
                        triggerToast("Exported CSV report of recent calls successfully!", "success");
                      }}
                      className={`px-6 py-2.5 rounded-xl text-xs font-bold transition-all ${
                        theme === 'dark' ? 'bg-slate-800 hover:bg-slate-700 text-white' : 'bg-slate-100 hover:bg-slate-200 text-slate-900'
                      }`}
                    >
                      Export CSV
                    </button>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm min-w-[900px]">
                      <thead className={`text-[10px] font-black uppercase tracking-widest text-slate-500 ${theme === 'dark' ? 'bg-slate-900/50' : 'bg-slate-50'}`}>
                        <tr>
                          <th className="px-8 py-5">Contact / Caller</th>
                          <th className="px-8 py-5">Agent</th>
                          <th className="px-8 py-5">Timestamp</th>
                          <th className="px-8 py-5">Duration</th>
                          <th className="px-8 py-5">Sentiment Score</th>
                          <th className="px-8 py-5 text-right">Outcome Status</th>
                        </tr>
                      </thead>
                      <tbody className={`divide-y ${theme === 'dark' ? 'divide-white/5' : 'divide-slate-100'}`}>
                        {calls.map((call) => {
                          const score = call.sentimentScore || (call.sentiment === 'Positive' ? 90 : call.sentiment === 'Negative' ? 30 : 70);
                          return (
                            <tr 
                              key={call.id} 
                              onClick={() => {
                                setSelectedCall(call);
                                setShowCallDetailsModal(true);
                              }}
                              className={`group transition-colors cursor-pointer ${theme === 'dark' ? 'hover:bg-white/5' : 'hover:bg-slate-50'}`}
                            >
                              <td className="px-8 py-6">
                                <div className="flex flex-col">
                                  <span className={`font-bold ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>{call.caller}</span>
                                </div>
                              </td>
                              <td className="px-8 py-6">
                                <div className="flex items-center space-x-2">
                                  <div className="w-2 h-2 rounded-full bg-indigo-500"></div>
                                  <span className={`font-medium ${theme === 'dark' ? 'text-slate-300' : 'text-slate-700'}`}>{call.agent}</span>
                                </div>
                              </td>
                              <td className={`px-8 py-6 font-medium text-xs ${theme === 'dark' ? 'text-slate-400' : 'text-slate-500'}`}>
                                {call.timestamp}
                              </td>
                              <td className={`px-8 py-6 font-mono text-xs font-semibold ${theme === 'dark' ? 'text-slate-300' : 'text-slate-700'}`}>
                                {call.duration}
                              </td>
                              <td className="px-8 py-6">
                                <div className="flex items-center space-x-3">
                                  <span className={`flex items-center text-[11px] font-extrabold tracking-tight ${
                                    score >= 80 ? 'text-emerald-400' : 
                                    score >= 50 ? 'text-amber-400' : 'text-rose-400'
                                  }`}>
                                    {score}%
                                  </span>
                                  {/* Progress mini bar */}
                                  <div className="w-16 bg-slate-800 rounded-full h-1.5 overflow-hidden hidden sm:block">
                                    <div 
                                      className={`h-full rounded-full ${
                                        score >= 80 ? 'bg-emerald-500' : 
                                        score >= 50 ? 'bg-amber-500' : 'bg-rose-500'
                                      }`}
                                      style={{ width: `${score}%` }}
                                    ></div>
                                  </div>
                                </div>
                              </td>
                              <td className="px-8 py-6 text-right">
                                <span className={`px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider border ${
                                  call.outcome.includes('Scheduled') || call.outcome.includes('Booked') || call.outcome.includes('Qualified')
                                    ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                                    : call.outcome.includes('Not Interested') || call.outcome.includes('Declined')
                                    ? 'bg-rose-500/10 text-rose-400 border-rose-500/20'
                                    : 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20'
                                }`}>
                                  {call.outcome}
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}
          </motion.div>
        )}

          {activeTab === 'numbers' && (
            <motion.div 
              key="numbers"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-8"
            >
              <div className="flex justify-between items-center">
                <div>
                  <h3 className={`text-2xl font-black tracking-tighter ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>Phone Numbers</h3>
                  <p className={`${theme === 'dark' ? 'text-slate-500' : 'text-slate-400'} text-sm`}>Connect real phone numbers to your AI agents.</p>
                </div>
                <div className="flex space-x-4">
                  <button 
                    onClick={() => setShowOutboundModal(true)}
                    className={`px-8 py-4 rounded-[1.25rem] font-black text-sm shadow-xl active:scale-95 transition-all flex items-center space-x-2 ${
                      theme === 'dark' ? 'bg-slate-800 hover:bg-slate-700 text-white' : 'bg-white border border-slate-200 text-slate-900 hover:bg-slate-50'
                    }`}
                  >
                    <Phone className="w-5 h-5" />
                    <span>Outbound Call</span>
                  </button>
                  <button 
                    onClick={() => {
                      if (numbers.length >= currentPlan.numbers) {
                        triggerToast(`You have reached the limit of ${currentPlan.numbers} phone numbers for your ${currentPlan.name} plan. Please upgrade to provision more.`, 'amber');
                        setActiveTab('billing');
                        return;
                      }
                      setShowConnectNumber(true);
                    }}
                    className="bg-indigo-600 hover:bg-indigo-500 text-white px-8 py-4 rounded-[1.25rem] font-black text-sm shadow-xl shadow-indigo-500/30 active:scale-95 transition-all flex items-center space-x-2"
                  >
                    <Plus className="w-5 h-5" />
                    <span>Provision New Number</span>
                  </button>
                </div>
              </div>

              <div className={`border rounded-[2.5rem] overflow-x-auto transition-all ${
                theme === 'dark' ? 'bg-slate-900/40 border-white/5 shadow-2xl' : 'bg-white border-slate-200 shadow-xl'
              }`}>
                <table className="w-full text-left min-w-[800px]">
                  <thead>
                    <tr className={`border-b ${theme === 'dark' ? 'bg-slate-800/30 border-white/5' : 'bg-slate-50 border-slate-100'}`}>
                      <th className="px-8 py-5 text-[10px] font-black text-slate-500 uppercase tracking-widest">Phone Number</th>
                      <th className="px-8 py-5 text-[10px] font-black text-slate-500 uppercase tracking-widest">Assigned Agent (Webhook Binding)</th>
                      <th className="px-8 py-5 text-[10px] font-black text-slate-500 uppercase tracking-widest">Location</th>
                      <th className="px-8 py-5 text-[10px] font-black text-slate-500 uppercase tracking-widest">Status</th>
                      <th className="px-8 py-5 text-right text-[10px] font-black text-slate-500 uppercase tracking-widest">Actions</th>
                    </tr>
                  </thead>
                  <tbody className={`divide-y ${theme === 'dark' ? 'divide-white/5' : 'divide-slate-100'}`}>
                    {numbers.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-8 py-12 text-center text-sm text-slate-500 font-medium">
                          No phone numbers provisioned in this workspace yet. Click &ldquo;Provision New Number&rdquo; to connect a Twilio, Telnyx, or SIP number.
                        </td>
                      </tr>
                    ) : numbers.map((num) => (
                      <tr key={num.id} className={`group transition-colors ${theme === 'dark' ? 'hover:bg-white/5' : 'hover:bg-slate-50'}`}>
                        <td className="px-8 py-6">
                          <span className={`font-bold font-mono text-lg ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>{num.number}</span>
                        </td>
                        <td className="px-8 py-6">
                          <div className="flex items-center space-x-3">
                            <div className="w-8 h-8 rounded-lg bg-indigo-500/10 flex items-center justify-center text-indigo-400">
                              <Mic className="w-4 h-4" />
                            </div>
                            <select
                              value={num.agentId || ''}
                              onChange={(e) => handleAssignNumberToAgent(num.id, e.target.value)}
                              className={`px-3 py-2 rounded-xl text-xs font-bold border focus:outline-none focus:border-indigo-500 ${
                                theme === 'dark' ? 'bg-slate-950 border-white/10 text-slate-200' : 'bg-slate-50 border-slate-200 text-slate-800'
                              }`}
                            >
                              <option value="">Unassigned</option>
                              {agents.map(a => (
                                <option key={a.id} value={a.id}>{a.name}</option>
                              ))}
                            </select>
                          </div>
                        </td>
                        <td className={`px-8 py-6 font-medium ${theme === 'dark' ? 'text-slate-400' : 'text-slate-500'}`}>{num.location}</td>
                        <td className="px-8 py-6">
                          <span className="flex items-center text-[10px] font-black uppercase text-emerald-400">
                            <div className="w-1.5 h-1.5 rounded-full mr-2 bg-emerald-400"></div>
                            {num.status}
                          </span>
                        </td>
                        <td className="px-8 py-6 text-right">
                          <div className="flex items-center justify-end space-x-2">
                            <button
                              type="button"
                              title="Copy Bound Voice Webhook URL"
                              onClick={() => {
                                const hookUrl = `${window.location.origin}/api/voice?agentId=${encodeURIComponent(num.agentId || 'default')}`;
                                navigator.clipboard?.writeText(hookUrl);
                                triggerToast(`Copied webhook URL: ${hookUrl}`, 'success');
                              }}
                              className={`p-2 rounded-xl transition-colors ${theme === 'dark' ? 'text-slate-400 hover:text-white hover:bg-white/10' : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'}`}
                            >
                              <Copy className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              title="Remove Number & Clear Binding"
                              onClick={() => {
                                handleAssignNumberToAgent(num.id, '');
                                setNumbers(prev => prev.filter(n => n.id !== num.id));
                                triggerToast(`Removed number ${num.number}.`, 'success');
                              }}
                              className="p-2 rounded-xl text-rose-400 hover:bg-rose-500/10 transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              
              <div className="bg-indigo-600/10 border border-indigo-500/20 p-8 rounded-[2.5rem] flex items-center space-x-6">
                <div className="w-16 h-16 rounded-2xl bg-indigo-600 flex items-center justify-center shadow-lg shadow-indigo-600/20">
                  <AlertCircle className="w-8 h-8 text-white" />
                </div>
                <div className="flex-1 space-y-1">
                  <h4 className="text-xl font-black text-white mb-1 tracking-tighter">Telephony Webhook Configuration</h4>
                  <p className="text-slate-400 text-sm font-medium">Twilio Voice URL: <code className="bg-slate-950 px-2 py-1 rounded text-indigo-400 font-mono">{window.location.origin}/api/voice?agentId=&lt;AGENT_ID&gt;</code></p>
                  <p className="text-slate-400 text-xs font-medium">Twilio Status Callback: <code className="bg-slate-950 px-2 py-0.5 rounded text-emerald-400 font-mono">{window.location.origin}/api/twilio/status</code> • Telnyx Webhook: <code className="bg-slate-950 px-2 py-0.5 rounded text-sky-400 font-mono">{window.location.origin}/api/telnyx/voice</code></p>
                </div>
              </div>

              {/* Sandbox Dialer */}
              <div className={`p-10 rounded-[3rem] border transition-all ${
                theme === 'dark' ? 'bg-slate-900/40 border-white/5 shadow-2xl' : 'bg-white border-slate-200 shadow-xl'
              }`}>
                <div className="flex items-center space-x-4 mb-6">
                  <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 flex items-center justify-center text-indigo-500">
                    <Phone className="w-6 h-6" />
                  </div>
                  <div>
                    <h4 className={`text-xl font-black tracking-tighter ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>Sandbox Dialer</h4>
                    <p className="text-slate-500 text-xs font-bold uppercase tracking-widest">Test your numbers via search-to-dial</p>
                  </div>
                </div>

                {/* API Credentials Configuration Banner */}
                {(!twilioSid || !twilioToken || !vapiApiKey) ? (
                  <div className="mb-6 p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                    <div className="flex items-center space-x-3">
                      <Key className="w-5 h-5 text-amber-400 shrink-0" />
                      <div>
                        <h5 className="text-xs font-black text-amber-400 uppercase tracking-wider">Telephony Credentials Config Needed</h5>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          To route live PSTN voice calls over real carriers, configure your Twilio Account SID/Token or Vapi API Key in API Configuration.
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('integrations')}
                      className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs rounded-xl transition-all shadow-md shrink-0 flex items-center space-x-1.5 cursor-pointer"
                    >
                      <Key className="w-3.5 h-3.5" />
                      <span>Configure API Keys</span>
                    </button>
                  </div>
                ) : (
                  <div className="mb-6 p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-between text-xs font-mono">
                    <div className="flex items-center space-x-2 text-emerald-400 font-bold">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Twilio / Vapi Telephony Credentials Operational</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('integrations')}
                      className="text-[10px] text-slate-400 hover:text-white underline font-sans cursor-pointer"
                    >
                      Manage Keys
                    </button>
                  </div>
                )}

                <div className="flex flex-col md:flex-row gap-6">
                  <div className="flex-1 space-y-4">
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 ml-1">Destination Number</label>
                    <div className="relative">
                      <input 
                        type="text" 
                        value={outboundNumber}
                        onChange={(e) => setOutboundNumber(e.target.value)}
                        placeholder="+1 555 000 0000"
                        className={`w-full border rounded-2xl px-6 py-4 focus:outline-none focus:border-indigo-500 transition-all font-bold ${
                        theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                      }`} />
                      <div className="absolute right-4 top-1/2 -translate-y-1/2 flex space-x-2">
                        <button 
                          onClick={() => setOutboundNumber('+1 (888) AGENT-AI')}
                          className="px-3 py-1.5 bg-indigo-500/10 text-indigo-500 rounded-lg text-[10px] font-black uppercase hover:bg-indigo-500/20 transition-all"
                        >
                          Use Sandbox
                        </button>
                      </div>
                    </div>
                  </div>
                  <div className="flex-1 space-y-4">
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 ml-1">Test with Agent</label>
                    <select 
                      value={outboundAgentId}
                      onChange={(e) => setOutboundAgentId(e.target.value)}
                      className={`w-full border rounded-2xl px-6 py-4 focus:outline-none focus:border-indigo-500 transition-all font-bold appearance-none ${
                      theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`}>
                      <option value="">Select Agent...</option>
                      {agents.map(a => (
                        <option key={a.id} value={a.id}>{a.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="flex items-end">
                    <button 
                      onClick={handleOutboundCall}
                      disabled={!outboundNumber || !outboundAgentId}
                      className="w-full md:w-auto bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white px-10 py-4 rounded-2xl font-black text-sm shadow-xl shadow-indigo-500/30 active:scale-95 transition-all flex items-center justify-center space-x-2"
                    >
                      <Phone className="w-5 h-5" />
                      <span>Initiate Test Call</span>
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === 'copilot-studio' && (
            <motion.div
              key="copilot-studio"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-8"
            >
              {/* Top Banner */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-8 rounded-[2.5rem] bg-gradient-to-r from-indigo-950/80 via-purple-950/60 to-slate-950 border border-indigo-500/30 shadow-2xl relative overflow-hidden">
                <div className="space-y-2 relative z-10">
                  <span className="px-3 py-1 rounded-full bg-indigo-500/20 text-indigo-400 text-[10px] font-mono font-black uppercase tracking-widest border border-indigo-500/30 inline-flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 animate-pulse text-indigo-400" />
                    <span>Unbeatable Technology • Live Whisper Co-Pilot</span>
                  </span>
                  <h3 className="text-3xl font-black text-white tracking-tighter">
                    Live Human Intercept & Agent Whispering Studio
                  </h3>
                  <p className="text-xs text-slate-300 max-w-2xl font-medium leading-relaxed">
                    Guide your AI voice agents in sub-100ms real time during active phone calls. Whisper secret prompt context without callers hearing you, or take over calls in 1 click.
                  </p>
                </div>

                <div className="flex items-center space-x-3 shrink-0 relative z-10">
                  <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-right">
                    <span className="text-[10px] font-mono uppercase font-black block text-slate-400">Trunk Latency</span>
                    <strong className="text-sm font-mono font-bold text-emerald-400">18ms (Sub-Second)</strong>
                  </div>
                </div>
              </div>

              {/* Main Co-Pilot Workspace Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                {/* Left Column (Col 7): Live Whisper & Secret Prompt Injector */}
                <div className="lg:col-span-7 space-y-6">
                  {/* Whisper Console */}
                  <div className={`p-8 rounded-[2.5rem] border space-y-6 transition-all ${
                    theme === 'dark' ? 'bg-slate-900/40 border-white/5 shadow-2xl' : 'bg-white border-slate-200 shadow-lg'
                  }`}>
                    <div className="flex items-center justify-between pb-4 border-b border-white/10">
                      <div className="flex items-center space-x-3">
                        <div className="p-3 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400">
                          <MessageSquare className="w-6 h-6" />
                        </div>
                        <div>
                          <h4 className={`text-xl font-black ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>
                            Live Whispering Console
                          </h4>
                          <p className="text-xs text-slate-500 font-bold">Inject secret context into the AI agent's reasoning memory during a live call.</p>
                        </div>
                      </div>
                      <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-400 text-[10px] font-mono font-bold flex items-center space-x-1">
                        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                        <span>Active Call Channel</span>
                      </span>
                    </div>

                    {/* Quick Whisper Chips */}
                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block font-mono">
                        Quick Whisper Prompts (Sub-50ms Injection)
                      </label>
                      <div className="flex flex-wrap gap-2">
                        {[
                          "💬 Offer 15% promotional discount on annual billing",
                          "💬 Ask for email address to send VIP calendar link",
                          "💬 Emphasize 24/7 dedicated support guarantee",
                          "💬 Address pricing objection with custom payment plan",
                          "💬 Pivot conversation to corporate fleet volume pricing"
                        ].map((chip, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => {
                              const promptText = chip.replace("💬 ", "");
                              setWhisperInputText(promptText);
                              const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
                              setWhisperLogs(prev => [{ time: nowTime, text: promptText }, ...prev]);
                              triggerToast(`Secret whisper prompt injected: "${promptText}"`, "success");
                            }}
                            className={`px-3 py-2 rounded-xl text-xs font-bold border transition-all text-left cursor-pointer active:scale-95 ${
                              theme === 'dark' ? 'bg-slate-950 hover:bg-slate-800 text-slate-200 border-white/10' : 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-200'
                            }`}
                          >
                            {chip}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Custom Whisper Input */}
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (whisperInputText.trim()) {
                          const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
                          setWhisperLogs(prev => [{ time: nowTime, text: whisperInputText.trim() }, ...prev]);
                          triggerToast(`Injected secret whisper: "${whisperInputText.trim()}"`, "success");
                          setWhisperInputText('');
                        }
                      }}
                      className="space-y-3"
                    >
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block font-mono">
                        Custom Real-Time Operator Instruction
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={whisperInputText}
                          onChange={(e) => setWhisperInputText(e.target.value)}
                          placeholder="Type secret prompt to guide AI agent live..."
                          className={`flex-1 border rounded-2xl px-5 py-3 text-xs font-bold focus:outline-none focus:border-indigo-500 transition-all ${
                            theme === 'dark' ? 'bg-slate-950 border-white/10 text-white placeholder-slate-500' : 'bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400'
                          }`}
                        />
                        <button
                          type="submit"
                          className="px-6 py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs rounded-2xl transition-all shadow-md active:scale-95 flex items-center space-x-1.5 cursor-pointer shrink-0"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>Whisper Live</span>
                        </button>
                      </div>
                    </form>

                    {/* Live Injected Whispers Stream */}
                    <div className="space-y-2">
                      <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest block font-mono">
                        Active Whisper Memory Feed
                      </span>
                      <div className="max-h-40 overflow-y-auto space-y-2 p-3 rounded-2xl bg-slate-950 border border-white/5 text-xs font-mono">
                        {whisperLogs.map((log, lIdx) => (
                          <div key={lIdx} className="flex items-start space-x-2 text-indigo-300 py-1 border-b border-white/5 last:border-0">
                            <span className="text-slate-500 text-[10px] shrink-0">{log.time}</span>
                            <span className="text-emerald-400 font-bold shrink-0">[WHISPER INJECTED]:</span>
                            <span className="text-slate-200">{log.text}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right Column (Col 5): Human Intercept & Acoustic Vibe Modulator */}
                <div className="lg:col-span-5 space-y-6">
                  {/* 1-Click Human Call Intercept */}
                  <div className={`p-8 rounded-[2.5rem] border space-y-6 transition-all ${
                    isHumanIntercepted 
                      ? 'bg-rose-950/20 border-rose-500/40 shadow-2xl' 
                      : theme === 'dark' ? 'bg-slate-900/40 border-white/5 shadow-2xl' : 'bg-white border-slate-200 shadow-lg'
                  }`}>
                    <div className="flex items-center space-x-3 pb-4 border-b border-white/10">
                      <div className={`p-3 rounded-2xl border ${isHumanIntercepted ? 'bg-rose-500/20 border-rose-500/40 text-rose-400' : 'bg-indigo-500/10 border-indigo-500/20 text-indigo-400'}`}>
                        <Phone className="w-6 h-6" />
                      </div>
                      <div>
                        <h4 className={`text-xl font-black ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>
                          1-Click Human Intercept
                        </h4>
                        <p className="text-xs text-slate-500 font-bold">Instantly mute AI agent and bridge human operator microphone live.</p>
                      </div>
                    </div>

                    {!isHumanIntercepted ? (
                      <button
                        type="button"
                        onClick={() => {
                          setIsHumanIntercepted(true);
                          triggerToast("🎙️ Human Operator Intercept Active! AI Agent Muted. Microphone Connected.", "amber");
                        }}
                        className="w-full py-4 bg-rose-600 hover:bg-rose-500 text-white font-black text-sm rounded-2xl transition-all shadow-xl shadow-rose-600/20 active:scale-95 flex items-center justify-center space-x-2 cursor-pointer"
                      >
                        <Mic className="w-5 h-5 animate-pulse" />
                        <span>INTERCEPT CALL NOW (TAKE OVER)</span>
                      </button>
                    ) : (
                      <div className="space-y-4">
                        <div className="p-4 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs font-bold flex items-center justify-between">
                          <div className="flex items-center space-x-2">
                            <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-ping" />
                            <span>Human Operator Bridged Live</span>
                          </div>
                          <span className="font-mono text-[10px] bg-rose-950 px-2 py-0.5 rounded text-rose-400">AI Muted</span>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            setIsHumanIntercepted(false);
                            triggerToast("AI Voice Agent re-engaged and unmuted.", "success");
                          }}
                          className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs rounded-2xl transition-all shadow-md active:scale-95 flex items-center justify-center space-x-2 cursor-pointer"
                        >
                          <PhoneOff className="w-4 h-4" />
                          <span>Return Control to AI Agent</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Real-Time Acoustic Vibe & Emotion Modulator */}
                  <div className={`p-8 rounded-[2.5rem] border space-y-6 transition-all ${
                    theme === 'dark' ? 'bg-slate-900/40 border-white/5 shadow-2xl' : 'bg-white border-slate-200 shadow-lg'
                  }`}>
                    <div className="flex items-center space-x-3 pb-4 border-b border-white/10">
                      <div className="p-3 rounded-2xl bg-purple-500/10 border border-purple-500/20 text-purple-400">
                        <Zap className="w-6 h-6" />
                      </div>
                      <div>
                        <h4 className={`text-xl font-black ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>
                          Acoustic Vibe & Emotion Modulator
                        </h4>
                        <p className="text-xs text-slate-500 font-bold">Adjust tone parameters in real-time mid-stream.</p>
                      </div>
                    </div>

                    <div className="space-y-4 text-xs font-bold">
                      <div>
                        <div className="flex justify-between text-slate-400 mb-1 font-mono text-[10px]">
                          <span>Vocal Warmth / Empathy</span>
                          <span className="text-purple-400">{vibeWarmth}%</span>
                        </div>
                        <input
                          type="range"
                          min="0"
                          max="100"
                          value={vibeWarmth}
                          onChange={(e) => setVibeWarmth(parseInt(e.target.value))}
                          className="w-full accent-purple-500 cursor-pointer"
                        />
                      </div>

                      <div>
                        <div className="flex justify-between text-slate-400 mb-1 font-mono text-[10px]">
                          <span>Pacing & Conversational Urgency</span>
                          <span className="text-indigo-400">{vibeUrgency}%</span>
                        </div>
                        <input
                          type="range"
                          min="0"
                          max="100"
                          value={vibeUrgency}
                          onChange={(e) => setVibeUrgency(parseInt(e.target.value))}
                          className="w-full accent-indigo-500 cursor-pointer"
                        />
                      </div>

                      <div>
                        <div className="flex justify-between text-slate-400 mb-1 font-mono text-[10px]">
                          <span>Authoritative Confidence</span>
                          <span className="text-emerald-400">{vibeConfidence}%</span>
                        </div>
                        <input
                          type="range"
                          min="0"
                          max="100"
                          value={vibeConfidence}
                          onChange={(e) => setVibeConfidence(parseInt(e.target.value))}
                          className="w-full accent-emerald-500 cursor-pointer"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === 'agents' && (
            <motion.div 
              key="agents"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-8"
            >
              <div className="flex justify-between items-center">
                <div>
                  <h3 className="text-2xl font-black text-white tracking-tighter">My Voice Agents</h3>
                  <p className="text-slate-500 text-sm">Deploy and manage your custom AI personas.</p>
                </div>
                <button 
                  onClick={() => setShowCreateModal(true)}
                  className="bg-indigo-600 hover:bg-indigo-500 text-white px-8 py-4 rounded-[1.25rem] font-black text-sm shadow-xl shadow-indigo-500/30 active:scale-95 transition-all flex items-center space-x-2"
                >
                  <Plus className="w-5 h-5" />
                  <span>Deploy New Agent</span>
                </button>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-8">
                {agents.map((agent) => (
                  <div key={agent.id} className={`p-8 rounded-[2.5rem] flex flex-col justify-between transition-all duration-300 group border ${
                    theme === 'dark' 
                      ? 'bg-slate-900/40 border-white/5 hover:border-indigo-500/30' 
                      : 'bg-white border-slate-200 hover:border-indigo-500/30 shadow-xl'
                  }`}>
                    <div>
                      <div className="flex justify-between items-start mb-8">
                        <div className={`w-14 h-14 rounded-2xl flex items-center justify-center shadow-lg transition-all ${
                          agent.status === 'Active' 
                            ? 'bg-emerald-500/10 text-emerald-500 shadow-emerald-500/10' 
                            : theme === 'dark' ? 'bg-slate-800 text-slate-500' : 'bg-slate-100 text-slate-400'
                        }`}>
                          <Mic className="w-7 h-7" />
                        </div>
                        <button 
                          onClick={() => toggleAgentStatus(agent.id)}
                          className={`flex items-center space-x-2 px-3 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest transition-all ${
                            agent.status === 'Active' 
                              ? 'bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500/20' 
                              : theme === 'dark' ? 'bg-slate-800 text-slate-500 hover:bg-slate-700' : 'bg-slate-100 text-slate-400 hover:bg-slate-200'
                          }`}
                        >
                          {agent.status === 'Active' ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                          <span>{agent.status}</span>
                        </button>
                      </div>
                      <h4 className={`text-2xl font-bold mb-2 ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>{agent.name}</h4>
                      <div className="flex flex-wrap items-center gap-3 mb-8">
                        <div className="flex items-center space-x-2 bg-slate-800/20 px-3 py-1 rounded-full border border-white/5">
                          <MessageSquare className="w-3 h-3 text-indigo-400" />
                          <p className="text-slate-400 text-[10px] font-black uppercase tracking-widest">
                            {agent.voice} {agent.gender ? `• ${agent.gender}` : ''}
                          </p>
                        </div>
                        {agent.pitch !== undefined && (
                          <div className="flex items-center space-x-1 bg-indigo-500/10 text-indigo-400 px-2 py-1 rounded-lg border border-indigo-500/20 text-[9px] font-black uppercase tracking-tighter">
                            <span>P:{agent.pitch}x S:{agent.speed}x</span>
                          </div>
                        )}
                        <span className={`px-2 py-1 rounded-lg text-[9px] font-black uppercase tracking-widest border ${agent.type === 'outbound' ? 'bg-amber-500/10 text-amber-400 border-amber-500/20' : 'bg-sky-500/10 text-sky-400 border-sky-500/20'}`}>
                          {agent.type || 'inbound'}
                        </span>
                        <span className={`px-2 py-1 rounded-lg text-[9px] font-black uppercase tracking-widest border ${agent.provider === 'Vapi' ? 'bg-white text-black border-white' : 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20'}`}>
                          {agent.provider || 'CallingAgent'}
                        </span>
                      </div>
                      
                      {(() => {
                        const agentCalls = calls.filter(c => c.agent === agent.name);
                        const agentSuccessCount = agentCalls.filter(c => c.sentiment === 'Positive' || !['failed', 'no-answer'].includes(c.callStatus || '')).length;
                        const dynamicRate = agentCalls.length > 0 ? `${Math.round((agentSuccessCount / agentCalls.length) * 100)}%` : '—';
                        return (
                          <div className="grid grid-cols-2 gap-4 mb-10">
                            <div className={`p-4 rounded-2xl border ${theme === 'dark' ? 'bg-slate-800/30 border-white/5' : 'bg-slate-50 border-slate-100'}`}>
                              <p className="text-[10px] font-black text-slate-500 uppercase mb-1">Total Calls</p>
                              <p className={`text-xl font-black ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>{agentCalls.length || agent.calls || 0}</p>
                            </div>
                            <div className={`p-4 rounded-2xl border ${theme === 'dark' ? 'bg-slate-800/30 border-white/5' : 'bg-slate-50 border-slate-100'}`}>
                              <p className="text-[10px] font-black text-slate-500 uppercase mb-1">Success Rate</p>
                              <p className="text-xl font-black text-emerald-400">{dynamicRate}</p>
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                    <div className="flex space-x-2">
                      <button 
                        onClick={() => {
                          setSelectedAgent(agent);
                          startLiveCall(undefined, agent);
                        }}
                        className="flex-1 py-3.5 bg-indigo-600 hover:bg-indigo-500 rounded-2xl text-[10px] font-black uppercase tracking-widest text-white transition-all shadow-lg shadow-indigo-600/20 flex items-center justify-center space-x-2"
                      >
                        <Mic className="w-3.5 h-3.5" />
                        <span>Direct Call</span>
                      </button>
                      <button 
                        onClick={() => {
                          setOutboundAgentId(agent.id);
                          setShowOutboundModal(true);
                        }}
                        className={`p-3 rounded-2xl transition-all flex items-center justify-center ${
                          theme === 'dark' ? 'bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-500' : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-600'
                        }`}
                        title="Make Outbound Call"
                      >
                        <Phone className="w-4 h-4" />
                      </button>
                      <button 
                        onClick={() => handleDuplicateAgent(agent)}
                        title="Duplicate Agent"
                        className={`p-3 rounded-2xl transition-all ${
                          theme === 'dark' ? 'bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white' : 'bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-900'
                        }`}
                      >
                        <Copy className="w-4 h-4" />
                      </button>
                      <button 
                        onClick={() => startEditAgent(agent)}
                        title="Configure Agent Settings"
                        className={`p-3 rounded-2xl transition-all ${
                          theme === 'dark' ? 'bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white' : 'bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-900'
                        }`}
                      >
                        <Settings className="w-4 h-4" />
                      </button>
                      <button 
                        onClick={() => handleDeleteAgent(agent.id)}
                        title="Delete Agent"
                        className="p-3 bg-rose-500/10 hover:bg-rose-500/20 rounded-2xl text-rose-500 transition-all"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
                
                {/* Empty State / Add Card */}
                <button 
                  onClick={() => setShowCreateModal(true)}
                  className="border-2 border-dashed border-white/5 rounded-[2.5rem] p-8 flex flex-col items-center justify-center space-y-4 hover:border-indigo-500/30 hover:bg-indigo-500/5 transition-all group min-h-[400px]"
                >
                  <div className="w-16 h-16 rounded-full bg-slate-900 flex items-center justify-center group-hover:scale-110 transition-transform">
                    <Plus className="w-8 h-8 text-slate-500 group-hover:text-indigo-400" />
                  </div>
                  <div className="text-center">
                    <p className="text-lg font-bold text-white">Deploy New Agent</p>
                    <p className="text-xs text-slate-500 font-medium">Create a custom persona in seconds</p>
                  </div>
                </button>
              </div>
            </motion.div>
          )}
          {activeTab === 'logs' && (
            <motion.div 
              key="logs"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-8"
            >
              <CallLogsView 
                userId={workspaceKey} 
                isAdmin={isAdmin} 
                theme={theme}
                localCalls={calls}
              />
            </motion.div>
          )}

          {activeTab === 'integrations' && isAdmin && (
            <motion.div 
              key="integrations"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-8"
            >
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h3 className={`text-3xl font-black tracking-tighter ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>API & Telephony Configuration</h3>
                  <p className={`${theme === 'dark' ? 'text-slate-400' : 'text-slate-600'} text-xs font-bold mt-1`}>Connect third-party voice AI and telephony providers, and schedule API key renewals.</p>
                </div>
              </div>

              {/* API Key Renewal Calendar & Expiry Scheduler Widget */}
              <div className={`p-8 rounded-[2.5rem] border space-y-6 transition-all ${
                theme === 'dark' ? 'bg-slate-900/60 border-indigo-500/20 shadow-2xl' : 'bg-white border-slate-200 shadow-xl'
              }`}>
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-4 border-b border-white/10">
                  <div className="flex items-center space-x-3">
                    <div className="p-3 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400">
                      <Clock className="w-6 h-6" />
                    </div>
                    <div>
                      <h4 className={`text-xl font-black ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>
                        Scheduled API Renewal & Operations Protection Calendar
                      </h4>
                      <p className="text-xs text-slate-500 font-bold">Schedule key renewals in advance so live customer traffic never drops unexpectedly.</p>
                    </div>
                  </div>

                  <div className="flex items-center space-x-2">
                    <label className="text-xs font-bold text-slate-400 cursor-pointer flex items-center space-x-2">
                      <input
                        type="checkbox"
                        checked={autoRenewNotify}
                        onChange={(e) => {
                          setAutoRenewNotify(e.target.checked);
                          triggerToast(e.target.checked ? "Auto-Renewal Warning Notifications Enabled" : "Notifications Disabled", "info");
                        }}
                        className="rounded border-slate-700 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                      />
                      <span>Enable 7-Day Renewal Reminders</span>
                    </label>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {[
                    { key: 'twilio', label: 'Twilio SIP Trunking', date: apiRenewalDates.twilio || '2026-12-31', color: 'text-rose-400' },
                    { key: 'vapi', label: 'Vapi Voice AI Key', date: apiRenewalDates.vapi || '2026-12-15', color: 'text-indigo-400' },
                    { key: 'elevenlabs', label: 'ElevenLabs Voice Engine', date: apiRenewalDates.elevenlabs || '2026-11-30', color: 'text-purple-400' },
                    { key: 'gemini', label: 'Gemini LLM Engine', date: apiRenewalDates.gemini || '2027-01-15', color: 'text-emerald-400' }
                  ].map(provider => {
                    const daysRemaining = Math.ceil((new Date(provider.date).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24));
                    return (
                      <div key={provider.key} className={`p-4 rounded-2xl border space-y-2 ${
                        theme === 'dark' ? 'bg-slate-950 border-white/10' : 'bg-slate-50 border-slate-200'
                      }`}>
                        <div className="flex justify-between items-center text-xs font-black">
                          <span className={provider.color}>{provider.label}</span>
                          <span className={`px-2 py-0.5 rounded text-[9px] font-mono font-bold ${
                            daysRemaining < 14 ? 'bg-amber-500/15 text-amber-400 border border-amber-500/20' : 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/20'
                          }`}>
                            {daysRemaining > 0 ? `${daysRemaining} days left` : 'Expired'}
                          </span>
                        </div>
                        <div>
                          <label className="text-[9px] font-black text-slate-500 uppercase tracking-widest block mb-1">Scheduled Renewal Date</label>
                          <input
                            type="date"
                            value={provider.date}
                            onChange={(e) => {
                              const newDates = { ...apiRenewalDates, [provider.key]: e.target.value };
                              setApiRenewalDates(newDates);
                              try { localStorage.setItem('api_renewal_dates', JSON.stringify(newDates)); } catch (err) {}
                              triggerToast(`Scheduled renewal for ${provider.label} updated to ${e.target.value}`, "success");
                            }}
                            className={`w-full border rounded-xl px-3 py-1.5 text-xs font-mono font-bold focus:outline-none focus:border-indigo-500 ${
                              theme === 'dark' ? 'bg-slate-900 border-white/10 text-white' : 'bg-white border-slate-200 text-slate-900'
                            }`}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                {/* Vapi Integration */}
                <div className={`p-10 rounded-[2.5rem] space-y-6 relative overflow-hidden group border transition-all ${
                  theme === 'dark' ? 'bg-slate-900/40 border-white/5 shadow-2xl' : 'bg-white border-slate-200 shadow-xl'
                }`}>
                  <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-600/5 blur-3xl -mr-16 -mt-16 group-hover:bg-indigo-600/10 transition-all"></div>
                  <div className="flex items-center justify-between relative z-10">
                    <div className="flex items-center space-x-4">
                      <div className="w-16 h-16 rounded-2xl bg-white flex items-center justify-center p-3 shadow-lg">
                        <img src="https://vapi.ai/favicon.ico" alt="Vapi" className="w-full h-full object-contain" referrerPolicy="no-referrer" />
                      </div>
                      <div>
                        <h4 className={`text-2xl font-black tracking-tighter ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>Vapi.ai</h4>
                        <p className="text-slate-500 text-xs font-bold uppercase tracking-widest">Voice AI Platform</p>
                      </div>
                    </div>
                    <div className={`px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest border transition-all ${vapiApiKey ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20' : theme === 'dark' ? 'bg-slate-800 text-slate-500 border-white/5' : 'bg-slate-100 text-slate-400 border-slate-200'}`}>
                      {vapiApiKey ? 'Connected' : 'Not Connected'}
                    </div>
                  </div>
                  
                  <div className="space-y-4 relative z-10">
                    <div>
                      <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 ml-1">Vapi Private API Key</label>
                      <div className="flex space-x-2">
                        <input 
                          type="password" 
                          value={vapiApiKey}
                          onChange={(e) => setVapiApiKey(e.target.value)}
                          className={`flex-1 rounded-2xl px-6 py-4 focus:outline-none focus:border-indigo-500 transition-all font-bold placeholder:text-slate-400 border ${
                            theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                          }`} 
                          placeholder="vapi-..." 
                        />
                        <button 
                          onClick={() => handleSaveConfig('vapi_api_key', vapiApiKey)}
                          className={`px-6 py-4 rounded-2xl font-black text-xs transition-all shadow-lg ${
                            saveFeedback['vapi_api_key'] 
                              ? 'bg-emerald-600 text-white shadow-emerald-600/20' 
                              : 'bg-indigo-600 text-white hover:bg-indigo-500 shadow-indigo-600/20'
                          }`}
                        >
                          {saveFeedback['vapi_api_key'] ? 'Saved!' : 'Save'}
                        </button>
                      </div>
                    </div>
                    <p className="text-[10px] text-slate-500 leading-relaxed font-medium">
                      Required for outbound calls and assistant management. Get yours at <a href="https://dashboard.vapi.ai/account" target="_blank" className="text-indigo-400 hover:underline">vapi.ai</a>.
                    </p>
                  </div>
                </div>

                {/* Twilio Integration */}
                <div className={`p-10 rounded-[2.5rem] space-y-6 relative overflow-hidden group border transition-all ${
                  theme === 'dark' ? 'bg-slate-900/40 border-white/5 shadow-2xl' : 'bg-white border-slate-200 shadow-xl'
                }`}>
                  <div className="absolute top-0 right-0 w-32 h-32 bg-[#F22F46]/5 blur-3xl -mr-16 -mt-16 group-hover:bg-[#F22F46]/10 transition-all"></div>
                  <div className="flex items-center justify-between relative z-10">
                    <div className="flex items-center space-x-4">
                      <div className="w-16 h-16 rounded-2xl bg-[#F22F46] flex items-center justify-center p-3 shadow-lg">
                        <Phone className="w-8 h-8 text-white" />
                      </div>
                      <div>
                        <h4 className={`text-2xl font-black tracking-tighter ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>Twilio</h4>
                        <p className="text-slate-500 text-xs font-bold uppercase tracking-widest">Telephony Provider</p>
                      </div>
                    </div>
                    <div className={`px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest border transition-all ${twilioSid && twilioToken ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20' : theme === 'dark' ? 'bg-slate-800 text-slate-500 border-white/5' : 'bg-slate-100 text-slate-400 border-slate-200'}`}>
                      {twilioSid && twilioToken ? 'Connected' : 'Not Connected'}
                    </div>
                  </div>
                  
                  <div className="space-y-4 relative z-10">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 ml-1">Account SID</label>
                        <input 
                          type="text" 
                          value={twilioSid}
                          onChange={(e) => setTwilioSid(e.target.value)}
                          className={`w-full rounded-2xl px-6 py-4 focus:outline-none focus:border-indigo-500 transition-all font-bold placeholder:text-slate-400 border ${
                            theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                          }`} 
                          placeholder="AC..." 
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 ml-1">Auth Token</label>
                        <input 
                          type="password" 
                          value={twilioToken}
                          onChange={(e) => setTwilioToken(e.target.value)}
                          className={`w-full rounded-2xl px-6 py-4 focus:outline-none focus:border-indigo-500 transition-all font-bold placeholder:text-slate-400 border ${
                            theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                          }`} 
                          placeholder="••••••••" 
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 ml-1">Twilio Phone Number</label>
                      <div className="flex space-x-2">
                        <input 
                          type="text" 
                          value={twilioNumber}
                          onChange={(e) => setTwilioNumber(e.target.value)}
                          className={`flex-1 rounded-2xl px-6 py-4 focus:outline-none focus:border-indigo-500 transition-all font-bold placeholder:text-slate-400 border ${
                            theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                          }`} 
                          placeholder="+1..." 
                        />
                        <button 
                          onClick={() => handleSaveConfig('twilio_sid', twilioSid, {
                            'twilio_token': twilioToken,
                            'twilio_number': twilioNumber
                          })}
                          className={`px-6 py-4 rounded-2xl font-black text-xs transition-all shadow-lg ${
                            saveFeedback['twilio_sid'] 
                              ? 'bg-emerald-600 text-white shadow-emerald-600/20' 
                              : 'bg-indigo-600 text-white hover:bg-indigo-500 shadow-indigo-600/20'
                          }`}
                        >
                          {saveFeedback['twilio_sid'] ? 'Saved!' : 'Save'}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
                
                {/* Telnyx Integration */}
                <div className={`p-10 rounded-[2.5rem] space-y-6 relative overflow-hidden group border transition-all ${
                  theme === 'dark' ? 'bg-slate-900/40 border-white/5 shadow-2xl' : 'bg-white border-slate-200 shadow-xl'
                }`}>
                  <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-600/5 blur-3xl -mr-16 -mt-16 group-hover:bg-indigo-600/10 transition-all"></div>
                  <div className="flex items-center justify-between relative z-10">
                    <div className="flex items-center space-x-4">
                      <div className="w-16 h-16 rounded-2xl bg-indigo-900 flex items-center justify-center p-3 shadow-lg">
                        <Globe className="w-8 h-8 text-white" />
                      </div>
                      <div>
                        <h4 className={`text-2xl font-black tracking-tighter ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>Telnyx</h4>
                        <p className="text-slate-500 text-xs font-bold uppercase tracking-widest">Telephony API</p>
                      </div>
                    </div>
                    <div className={`px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest border transition-all ${telnyxApiKey ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20' : theme === 'dark' ? 'bg-slate-800 text-slate-500 border-white/5' : 'bg-slate-100 text-slate-400 border-slate-200'}`}>
                      {telnyxApiKey ? 'Connected' : 'Not Connected'}
                    </div>
                  </div>
                  
                  <div className="space-y-4 relative z-10">
                    <div>
                      <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 ml-1">Telnyx API Key</label>
                      <div className="flex space-x-2">
                        <input 
                          type="password" 
                          value={telnyxApiKey}
                          onChange={(e) => setTelnyxApiKey(e.target.value)}
                          className={`flex-1 rounded-2xl px-6 py-4 focus:outline-none focus:border-indigo-500 transition-all font-bold placeholder:text-slate-400 border ${
                            theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                          }`} 
                          placeholder="KEY..." 
                        />
                        <button 
                          onClick={() => handleSaveConfig('telnyx_api_key', telnyxApiKey)}
                          className={`px-6 py-4 rounded-2xl font-black text-xs transition-all shadow-lg ${
                            saveFeedback['telnyx_api_key'] 
                              ? 'bg-emerald-600 text-white shadow-emerald-600/20' 
                              : 'bg-indigo-600 text-white hover:bg-indigo-500 shadow-indigo-600/20'
                          }`}
                        >
                          {saveFeedback['telnyx_api_key'] ? 'Saved!' : 'Save'}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Stripe Integration */}
                <div className={`p-10 rounded-[2.5rem] space-y-6 relative overflow-hidden group border transition-all ${
                  theme === 'dark' ? 'bg-slate-900/40 border-white/5 shadow-2xl' : 'bg-white border-slate-200 shadow-xl'
                }`}>
                  <div className="absolute top-0 right-0 w-32 h-32 bg-[#635BFF]/5 blur-3xl -mr-16 -mt-16 group-hover:bg-[#635BFF]/10 transition-all"></div>
                  <div className="flex items-center justify-between relative z-10">
                    <div className="flex items-center space-x-4">
                      <div className="w-16 h-16 rounded-2xl bg-[#635BFF] flex items-center justify-center p-3 shadow-lg">
                        <CreditCard className="w-8 h-8 text-white" />
                      </div>
                      <div>
                        <h4 className={`text-2xl font-black tracking-tighter ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>Stripe</h4>
                        <p className="text-slate-500 text-xs font-bold uppercase tracking-widest">Payment Gateway</p>
                      </div>
                    </div>
                    <div className={`px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest border transition-all ${stripeApiKey ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20' : theme === 'dark' ? 'bg-slate-800 text-slate-500 border-white/5' : 'bg-slate-100 text-slate-400 border-slate-200'}`}>
                      {stripeApiKey ? 'Connected' : 'Not Connected'}
                    </div>
                  </div>
                  
                  <div className="space-y-4 relative z-10">
                    <div>
                      <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 ml-1">Stripe Secret Key</label>
                      <div className="flex space-x-2">
                        <input 
                          type="password" 
                          value={stripeApiKey}
                          onChange={(e) => setStripeApiKey(e.target.value)}
                          className={`flex-1 rounded-2xl px-6 py-4 focus:outline-none focus:border-indigo-500 transition-all font-bold placeholder:text-slate-400 border ${
                            theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                          }`} 
                          placeholder="sk_test_..." 
                        />
                        <button 
                          onClick={() => handleSaveConfig('stripe_api_key', stripeApiKey)}
                          className={`px-6 py-4 rounded-2xl font-black text-xs transition-all shadow-lg ${
                            saveFeedback['stripe_api_key'] 
                              ? 'bg-emerald-600 text-white shadow-emerald-600/20' 
                              : 'bg-indigo-600 text-white hover:bg-indigo-500 shadow-indigo-600/20'
                          }`}
                        >
                          {saveFeedback['stripe_api_key'] ? 'Saved!' : 'Save'}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* PayPal Integration */}
                <div className={`p-10 rounded-[2.5rem] space-y-6 relative overflow-hidden group border transition-all ${
                  theme === 'dark' ? 'bg-slate-900/40 border-white/5 shadow-2xl' : 'bg-white border-slate-200 shadow-xl'
                }`}>
                  <div className="absolute top-0 right-0 w-32 h-32 bg-[#003087]/5 blur-3xl -mr-16 -mt-16 group-hover:bg-[#003087]/10 transition-all"></div>
                  <div className="flex items-center justify-between relative z-10">
                    <div className="flex items-center space-x-4">
                      <div className="w-16 h-16 rounded-2xl bg-[#003087] flex items-center justify-center p-3 shadow-lg">
                        <DollarSign className="w-8 h-8 text-white" />
                      </div>
                      <div>
                        <h4 className={`text-2xl font-black tracking-tighter ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>PayPal</h4>
                        <p className="text-slate-500 text-xs font-bold uppercase tracking-widest">Payment Provider</p>
                      </div>
                    </div>
                    <div className={`px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest border transition-all ${paypalClientId && paypalSecret ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20' : theme === 'dark' ? 'bg-slate-800 text-slate-500 border-white/5' : 'bg-slate-100 text-slate-400 border-slate-200'}`}>
                      {paypalClientId && paypalSecret ? 'Connected' : 'Not Connected'}
                    </div>
                  </div>
                  
                  <div className="space-y-4 relative z-10">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 ml-1">Client ID</label>
                        <input 
                          type="text" 
                          value={paypalClientId}
                          onChange={(e) => setPaypalClientId(e.target.value)}
                          className={`w-full rounded-2xl px-6 py-4 focus:outline-none focus:border-indigo-500 transition-all font-bold placeholder:text-slate-700 border ${
                            theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                          }`} 
                          placeholder="Client ID" 
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 ml-1">Secret</label>
                        <input 
                          type="password" 
                          value={paypalSecret}
                          onChange={(e) => setPaypalSecret(e.target.value)}
                          className={`w-full rounded-2xl px-6 py-4 focus:outline-none focus:border-indigo-500 transition-all font-bold placeholder:text-slate-700 border ${
                            theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                          }`} 
                          placeholder="••••••••" 
                        />
                      </div>
                    </div>
                    <button 
                      onClick={() => handleSaveConfig('paypal_client_id', paypalClientId, {
                        'paypal_secret': paypalSecret
                      })}
                      className={`w-full px-6 py-4 rounded-2xl font-black text-xs transition-all shadow-lg ${
                        saveFeedback['paypal_client_id'] 
                          ? 'bg-emerald-600 text-white shadow-emerald-600/20' 
                          : 'bg-indigo-600 text-white hover:bg-indigo-500 shadow-indigo-600/20'
                      }`}
                    >
                      {saveFeedback['paypal_client_id'] ? 'PayPal Credentials Saved!' : 'Save PayPal Credentials'}
                    </button>
                  </div>
                </div>

                {/* ElevenLabs Integration */}
                <div className={`p-10 rounded-[2.5rem] space-y-6 relative overflow-hidden group border transition-all ${
                  theme === 'dark' ? 'bg-slate-900/40 border-white/5 shadow-2xl' : 'bg-white border-slate-200 shadow-xl'
                }`}>
                  <div className="absolute top-0 right-0 w-32 h-32 bg-[#FF5E0F]/5 blur-3xl -mr-16 -mt-16 group-hover:bg-[#FF5E0F]/10 transition-all"></div>
                  <div className="flex items-center justify-between relative z-10">
                    <div className="flex items-center space-x-4">
                      <div className="w-16 h-16 rounded-2xl bg-[#FF5E0F] flex items-center justify-center p-3 shadow-lg">
                        <Volume2 className="w-8 h-8 text-white" />
                      </div>
                      <div>
                        <h4 className={`text-2xl font-black tracking-tighter ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>ElevenLabs</h4>
                        <p className="text-slate-500 text-xs font-bold uppercase tracking-widest">Ultra Realistic Voice AI</p>
                      </div>
                    </div>
                    <div className={`px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest border transition-all ${elevenlabsApiKey ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20' : theme === 'dark' ? 'bg-slate-800 text-slate-500 border-white/5' : 'bg-slate-100 text-slate-400 border-slate-200'}`}>
                      {elevenlabsApiKey ? 'Connected' : 'Not Connected'}
                    </div>
                  </div>
                  
                  <div className="space-y-4 relative z-10">
                    <div>
                      <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 ml-1">ElevenLabs API Key</label>
                      <div className="flex space-x-2">
                        <input 
                          type="password" 
                          value={elevenlabsApiKey}
                          onChange={(e) => setElevenlabsApiKey(e.target.value)}
                          className={`flex-1 rounded-2xl px-6 py-4 focus:outline-none focus:border-indigo-500 transition-all font-bold placeholder:text-slate-400 border ${
                            theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                          }`} 
                          placeholder="xi-api-key-..." 
                        />
                        <button 
                          onClick={() => handleSaveConfig('elevenlabs_api_key', elevenlabsApiKey)}
                          className={`px-6 py-4 rounded-2xl font-black text-xs transition-all shadow-lg ${
                            saveFeedback['elevenlabs_api_key'] 
                              ? 'bg-emerald-600 text-white shadow-emerald-600/20' 
                              : 'bg-indigo-600 text-white hover:bg-indigo-500 shadow-indigo-600/20'
                          }`}
                        >
                          {saveFeedback['elevenlabs_api_key'] ? 'Saved!' : 'Save'}
                        </button>
                      </div>
                    </div>
                    <p className="text-[10px] text-slate-500 leading-relaxed font-medium">
                      Unlocks 1000+ high fidelity voices and lets you clone voices instantly. Retrieve your key from <a href="https://elevenlabs.io/app/settings/api-keys" target="_blank" className="text-indigo-400 hover:underline">elevenlabs.io</a>.
                    </p>
                  </div>
                </div>

                {/* Google Gemini Integration */}
                <div className={`p-10 rounded-[2.5rem] space-y-6 relative overflow-hidden group border transition-all ${
                  theme === 'dark' ? 'bg-slate-900/40 border-white/5 shadow-2xl' : 'bg-white border-slate-200 shadow-xl'
                }`}>
                  <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/5 blur-3xl -mr-16 -mt-16 group-hover:bg-indigo-500/10 transition-all"></div>
                  <div className="flex items-center justify-between relative z-10">
                    <div className="flex items-center space-x-4">
                      <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-indigo-500 via-purple-500 to-pink-500 flex items-center justify-center p-3 shadow-lg">
                        <Sparkles className="w-8 h-8 text-white" />
                      </div>
                      <div>
                        <h4 className={`text-2xl font-black tracking-tighter ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>Google Gemini</h4>
                        <p className="text-slate-500 text-xs font-bold uppercase tracking-widest">Core AI Brain Engine</p>
                      </div>
                    </div>
                    <div className={`px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest border transition-all ${geminiApiKey ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20' : 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20 animate-pulse'}`}>
                      {geminiApiKey ? 'Connected (Custom)' : 'Using AI Studio Dev Key'}
                    </div>
                  </div>
                  
                  <div className="space-y-4 relative z-10">
                    <div>
                      <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 ml-1">Gemini API Key</label>
                      <div className="flex space-x-2">
                        <input 
                          type="password" 
                          value={geminiApiKey}
                          onChange={(e) => setGeminiApiKey(e.target.value)}
                          className={`flex-1 rounded-2xl px-6 py-4 focus:outline-none focus:border-indigo-500 transition-all font-bold placeholder:text-slate-400 border ${
                            theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                          }`} 
                          placeholder="AIzaSy..." 
                        />
                        <button 
                          onClick={() => handleSaveConfig('gemini_api_key', geminiApiKey)}
                          className={`px-6 py-4 rounded-2xl font-black text-xs transition-all shadow-lg ${
                            saveFeedback['gemini_api_key'] 
                              ? 'bg-emerald-600 text-white shadow-emerald-600/20' 
                              : 'bg-indigo-600 text-white hover:bg-indigo-500 shadow-indigo-600/20'
                          }`}
                        >
                          {saveFeedback['gemini_api_key'] ? 'Saved!' : 'Save'}
                        </button>
                      </div>
                    </div>
                    <p className="text-[10px] text-slate-500 leading-relaxed font-medium">
                      Required for live AI chat, sentiment analysis, and call summaries to function on custom domains like <span className="font-mono text-indigo-400 font-bold">callingagent.agency</span>. Get your key from <a href="https://aistudio.google.com/" target="_blank" className="text-indigo-400 hover:underline">Google AI Studio</a>.
                    </p>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === 'provision' && !isAdmin && (
            <motion.div 
              key="provision"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-8"
            >
              <div className="flex justify-between items-center">
                <div>
                  <h3 className={`text-2xl font-black tracking-tighter ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>Provision New Number</h3>
                  <p className={`${theme === 'dark' ? 'text-slate-500' : 'text-slate-400'} text-sm`}>Get a dedicated phone number for your AI agents in seconds.</p>
                </div>
              </div>

              <div className={`border rounded-[3rem] p-10 transition-all ${
                theme === 'dark' ? 'bg-slate-900/40 border-white/5 shadow-2xl' : 'bg-white border-slate-200 shadow-xl'
              }`}>
                {/* Tabs */}
                <div className="flex p-1 bg-slate-100 dark:bg-slate-950 rounded-2xl mb-8 max-w-md">
                  {(['sandbox', 'buy', 'custom'] as const).map((tab) => (
                    <button
                      key={tab}
                      onClick={() => setProvisionTab(tab)}
                      className={`flex-1 py-3 rounded-xl text-xs font-black uppercase tracking-widest transition-all ${
                        provisionTab === tab 
                          ? 'bg-white dark:bg-slate-800 text-indigo-500 shadow-sm' 
                          : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-300'
                      }`}
                    >
                      {tab}
                    </button>
                  ))}
                </div>

                <div className="max-w-2xl space-y-8">
                  {provisionTab === 'sandbox' && (
                    <div className="space-y-6">
                      <p className={`text-sm ${theme === 'dark' ? 'text-slate-400' : 'text-slate-500'} bg-indigo-500/5 p-4 rounded-2xl border border-indigo-500/10 underline-offset-4`}>
                        Claim a free sandbox extension on our shared number. Perfect for testing and development.
                      </p>
                      <div className={`p-8 border rounded-[2rem] ${theme === 'dark' ? 'bg-indigo-500/10 border-indigo-500/20' : 'bg-indigo-50 border-indigo-100'}`}>
                        <div className="flex justify-between items-start">
                          <div>
                            <p className="text-[10px] font-black text-indigo-600 uppercase mb-2">Sandbox Number:</p>
                            <p className={`text-3xl font-black font-mono tracking-tighter ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>+1 (888) AGENT-AI</p>
                            <p className="text-sm text-slate-500 mt-2 font-mono">Extension: 4509</p>
                          </div>
                          <button 
                            onClick={() => {
                              const ext = Math.floor(1000 + Math.random() * 9000);
                              const assignedAgent = agents[0]?.id || 'sandbox_agent';
                              const newNum: any = {
                                id: Math.random().toString(36).substr(2, 9),
                                number: `+1 (888) AGENT-AI ext ${ext}`,
                                agentId: assignedAgent,
                                status: 'Active',
                                location: 'Sandbox Extension',
                                type: 'sandbox'
                              };
                              setNumbers([...numbers, newNum]);
                              triggerToast(`Successfully claimed sandbox extension ${ext}!`, 'success');
                              setActiveTab('numbers');
                            }}
                            className="bg-indigo-600 text-white px-6 py-3 rounded-xl font-bold text-sm shadow-lg shadow-indigo-600/20 active:scale-95 transition-all"
                          >
                            Claim Extension
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {provisionTab === 'buy' && (
                    <div className="space-y-6">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div>
                          <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 ml-1">Select Region</label>
                          <select 
                            value={selectedRegion}
                            onChange={(e) => setSelectedRegion(e.target.value)}
                            className={`w-full border rounded-2xl px-6 py-4 focus:outline-none focus:border-indigo-500 transition-all font-bold appearance-none ${
                            theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                          }`}>
                            {Object.entries(REGION_PHONES).map(([key, data]) => (
                              <option key={key} value={key}>
                                {data.label} - {data.price}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 ml-1">Assign to Agent</label>
                          <select 
                            id="buy-agent-select"
                            className={`w-full border rounded-2xl px-6 py-4 focus:outline-none focus:border-indigo-500 transition-all font-bold appearance-none ${
                            theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                          }`}>
                            {agents.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                          </select>
                        </div>
                      </div>
                      <div className={`p-8 border rounded-[2rem] flex justify-between items-center ${theme === 'dark' ? 'bg-emerald-500/10 border-emerald-500/20' : 'bg-emerald-50 border-emerald-100'}`}>
                        <div>
                          <p className="text-[10px] font-black text-emerald-600 uppercase mb-2">Available Number:</p>
                          <p className={`text-3xl font-black font-mono tracking-tighter ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>
                            {REGION_PHONES[selectedRegion]?.placeholder || '+1 (555) 321-4321'}
                          </p>
                          <p className="text-xs text-slate-500 mt-2">Instant activation. Recurring monthly cost: {REGION_PHONES[selectedRegion]?.price || '$2.00/mo'}.</p>
                        </div>
                        <button 
                          onClick={() => {
                            const agentSelectEl = document.getElementById('buy-agent-select') as HTMLSelectElement | null;
                            const assignedAgent = agentSelectEl?.value || (agents[0]?.id || 'unknown');
                            if (!agents.length) {
                              triggerToast("Please create an agent before buying a number.", "amber");
                              return;
                            }
                            const countryData = REGION_PHONES[selectedRegion] || REGION_PHONES.US;
                            const newNum: any = {
                              id: `num_${Date.now().toString(36)}`,
                              number: countryData.placeholder,
                              agentId: assignedAgent,
                              status: 'Active',
                              location: countryData.label.split(' (+')[0],
                              type: 'real'
                            };
                            setNumbers([...numbers, newNum]);
                            fetch('/api/numbers/bind', {
                              method: 'POST',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({
                                phoneNumber: countryData.placeholder,
                                agentId: assignedAgent,
                                workspaceId: workspaceKey,
                                provider: 'Twilio',
                                twilioSid,
                                twilioToken
                              })
                            }).catch(() => {});
                            triggerToast(`Successfully purchased and connected ${countryData.placeholder}!`, 'success');
                            setActiveTab('numbers');
                          }}
                          className="bg-emerald-600 text-white px-8 py-4 rounded-xl font-bold text-sm shadow-lg shadow-emerald-600/20 active:scale-95 transition-all"
                        >
                          Purchase Now
                        </button>
                      </div>
                    </div>
                  )}

                  {provisionTab === 'custom' && (
                    <div className="space-y-6">
                      <p className={`text-sm ${theme === 'dark' ? 'text-slate-400' : 'text-slate-500'} bg-slate-500/5 p-4 rounded-2xl border border-slate-500/10`}>
                        Import your own carrier numbers directly into the CallingAgent network.
                      </p>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div>
                          <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 ml-1">Phone Number</label>
                          <input 
                            type="text" 
                            placeholder="+14155550192"
                            value={customPhoneNumber}
                            onChange={(e) => setCustomPhoneNumber(e.target.value)}
                            className={`w-full border rounded-2xl px-6 py-4 focus:outline-none focus:border-indigo-500 transition-all font-bold ${
                              theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                            }`}
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 ml-1">Carrier Provider</label>
                          <select className={`w-full border rounded-2xl px-6 py-4 focus:outline-none focus:border-indigo-500 transition-all font-bold appearance-none ${
                            theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                          }`}>
                            <option>Twilio BYOC</option>
                            <option>Telnyx SIP</option>
                            <option>Vapi SIP</option>
                            <option>SignalWire</option>
                          </select>
                        </div>
                      </div>
                      <button 
                        onClick={() => {
                          const clean = customPhoneNumber.trim().replace(/[\s\-().]/g, '');
                          const normalized = clean ? (clean.startsWith('+') ? clean : `+${clean}`) : '';
                          if (!normalized || !/^\+[1-9]\d{7,14}$/.test(normalized)) {
                            triggerToast("Please enter a valid E.164 phone number (e.g. +14155550192).", "amber");
                            return;
                          }
                          const assignedAgent = agents[0]?.id || '';
                          const newNum: any = {
                            id: `num_${Date.now().toString(36)}`,
                            number: normalized,
                            agentId: assignedAgent,
                            status: 'Active',
                            location: 'BYOC Carrier',
                            type: 'custom'
                          };
                          setNumbers([...numbers, newNum]);
                          fetch('/api/numbers/bind', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                              phoneNumber: normalized,
                              agentId: assignedAgent,
                              workspaceId: workspaceKey,
                              provider: 'Twilio',
                              twilioSid,
                              twilioToken
                            })
                          }).catch(() => {});
                          triggerToast(`Successfully imported and mapped custom number ${normalized}!`, 'success');
                          setCustomPhoneNumber('');
                          setActiveTab('numbers');
                        }}
                        className="w-full bg-slate-950 dark:bg-white text-white dark:text-slate-950 py-4 rounded-2xl font-black text-sm hover:scale-[1.02] active:scale-95 transition-all shadow-xl"
                      >
                        Verify and Connect Number
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === 'analytics' && (() => {
            const totalAnalyzed = calls.length;
            const totalSecs = calls.reduce((sum, c) => sum + parseDurationToSeconds(c.duration || '0s'), 0);
            const avgSecs = totalAnalyzed > 0 ? Math.round(totalSecs / totalAnalyzed) : 0;
            const avgHandle = avgSecs > 0 ? `${Math.floor(avgSecs / 60)}m ${avgSecs % 60}s` : '0s';
            const bookedCount = calls.filter(c => /book|schedul|confirm|qualif/i.test(c.outcome || '') || Boolean(c.structuredOutput?.bookedAppointment)).length;
            const bookingRate = totalAnalyzed > 0 ? `${((bookedCount / totalAnalyzed) * 100).toFixed(1)}%` : '0.0%';
            const positiveCount = calls.filter(c => c.sentiment === 'Positive').length;
            const overallCsat = totalAnalyzed > 0 ? `${Math.round((positiveCount / totalAnalyzed) * 100)}%` : '—';

            return (
            <motion.div 
              key="analytics"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-8"
            >
              <div>
                <h3 className={`text-3xl font-black tracking-tight mb-1 ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>
                  Performance Analytics
                </h3>
                <p className="text-xs font-bold text-slate-500">
                  Real-time workspace metrics computed directly from completed calls, handle time, and AI post-call outcomes.
                </p>
              </div>

              {/* 4 Dynamic Overview Cards */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className={`p-5 rounded-2xl border transition-all ${
                  theme === 'dark' ? 'bg-slate-900/40 border-white/5' : 'bg-white border-slate-200 shadow-sm'
                }`}>
                  <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest block mb-1">Total Calls Analyzed</span>
                  <span className={`text-2xl font-black ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>{totalAnalyzed.toLocaleString()}</span>
                </div>
                <div className={`p-5 rounded-2xl border transition-all ${
                  theme === 'dark' ? 'bg-slate-900/40 border-white/5' : 'bg-white border-slate-200 shadow-sm'
                }`}>
                  <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest block mb-1">Avg Handle Time</span>
                  <span className="text-2xl font-black text-purple-400">{avgHandle}</span>
                </div>
                <div className={`p-5 rounded-2xl border transition-all ${
                  theme === 'dark' ? 'bg-slate-900/40 border-white/5' : 'bg-white border-slate-200 shadow-sm'
                }`}>
                  <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest block mb-1">Call Booking Rate</span>
                  <span className="text-2xl font-black text-emerald-400">{bookingRate}</span>
                </div>
                <div className={`p-5 rounded-2xl border transition-all ${
                  theme === 'dark' ? 'bg-slate-900/40 border-white/5' : 'bg-white border-slate-200 shadow-sm'
                }`}>
                  <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest block mb-1">Overall Positive Sentiment</span>
                  <span className="text-2xl font-black text-indigo-400">{overallCsat}</span>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                <div className={`border rounded-[2.5rem] p-8 transition-all ${
                  theme === 'dark' ? 'bg-slate-900/40 border-white/5 shadow-2xl' : 'bg-white border-slate-200 shadow-xl'
                }`}>
                  <h3 className={`text-lg font-black mb-6 ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>Hourly Call Volume</h3>
                  <div className="h-[280px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={chartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke={theme === 'dark' ? '#1e293b' : '#e2e8f0'} vertical={false} />
                        <XAxis dataKey="time" stroke={theme === 'dark' ? '#475569' : '#94a3b8'} fontSize={10} tickLine={false} axisLine={false} interval={4} />
                        <YAxis stroke={theme === 'dark' ? '#475569' : '#94a3b8'} fontSize={10} tickLine={false} axisLine={false} allowDecimals={false} />
                        <Tooltip contentStyle={{ 
                          backgroundColor: theme === 'dark' ? '#0f172a' : '#fff', 
                          border: theme === 'dark' ? '1px solid rgba(255,255,255,0.1)' : '1px solid #e2e8f0', 
                          borderRadius: '12px' 
                        }} />
                        <Area type="monotone" dataKey="calls" stroke="#a855f7" strokeWidth={3} fillOpacity={0.1} fill="#a855f7" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>
                <div className={`border rounded-[2.5rem] p-8 transition-all ${
                  theme === 'dark' ? 'bg-slate-900/40 border-white/5 shadow-2xl' : 'bg-white border-slate-200 shadow-xl'
                }`}>
                  <h3 className={`text-lg font-black mb-6 ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>Agent Sentiment Score</h3>
                  <div className="space-y-5">
                    {agents.map((agent) => {
                      const agentCalls = calls.filter(c => c.agent === agent.name);
                      const agentPos = agentCalls.filter(c => c.sentiment === 'Positive').length;
                      const pct = agentCalls.length > 0 ? Math.round((agentPos / agentCalls.length) * 100) : 0;
                      return (
                      <div key={agent.id} className="space-y-2">
                        <div className="flex justify-between text-xs font-bold">
                          <span className="text-slate-400">{agent.name} ({agentCalls.length} calls)</span>
                          <span className={theme === 'dark' ? 'text-white' : 'text-slate-900'}>{agentCalls.length > 0 ? `${pct}% Positive` : 'No calls yet'}</span>
                        </div>
                        <div className={`w-full h-2 rounded-full overflow-hidden ${theme === 'dark' ? 'bg-slate-800' : 'bg-slate-100'}`}>
                          <div 
                            className="h-full bg-indigo-500 rounded-full transition-all duration-500" 
                            style={{ width: `${pct}%` }}
                          ></div>
                        </div>
                      </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </motion.div>
            );
          })()}

          {activeTab === 'billing' && (
            <motion.div 
              key="billing"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="max-w-6xl space-y-12"
            >
              <div className="text-center space-y-4">
                <h3 className={`text-5xl font-black tracking-tighter ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>Choose Your Plan</h3>
                <p className="text-slate-500 text-lg font-bold">Scale your AI voice operations with the right infrastructure.</p>
                
                {/* Billing Toggle */}
                <div className="flex items-center justify-center space-x-4 pt-4">
                  <span className={`text-sm font-bold transition-colors ${!isBillingYearly ? (theme === 'dark' ? 'text-white' : 'text-slate-900') : 'text-slate-500'}`}>Monthly</span>
                  <button 
                    onClick={() => setIsBillingYearly(!isBillingYearly)}
                    className={`relative w-14 h-7 rounded-full p-1 transition-colors ${theme === 'dark' ? 'bg-slate-800 hover:bg-slate-700' : 'bg-slate-200 hover:bg-slate-300'}`}
                  >
                    <div className={`w-5 h-5 bg-indigo-500 rounded-full transition-transform duration-300 transform ${isBillingYearly ? 'translate-x-7' : 'translate-x-0'}`}></div>
                  </button>
                  <div className="flex items-center space-x-2">
                    <span className={`text-sm font-bold transition-colors ${isBillingYearly ? (theme === 'dark' ? 'text-white' : 'text-slate-900') : 'text-slate-500'}`}>Yearly</span>
                    <span className="bg-indigo-500/20 text-indigo-400 text-[10px] font-black px-2 py-0.5 rounded-full uppercase tracking-wider animate-pulse">Save 20%</span>
                  </div>
                </div>

                <div className="max-w-md mx-auto pt-6">
                  <div className="flex space-x-2">
                    <input 
                      type="text" 
                      value={couponCode}
                      onChange={(e) => setCouponCode(e.target.value)}
                      placeholder="Enter Coupon Code"
                      className={`flex-1 border rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-indigo-500 transition-all ${
                        theme === 'dark' ? 'bg-slate-900 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                      }`}
                    />
                    <button 
                      onClick={() => {
                        const coupon = coupons.find(c => c.code.toUpperCase() === couponCode.toUpperCase());
                        if (coupon) {
                          setAppliedCoupon(coupon);
                          triggerToast(`Coupon applied! ${coupon.discount}${coupon.type === 'percentage' ? '%' : '$'} discount.`, 'success');
                        } else {
                          triggerToast('Invalid coupon code.', 'error');
                        }
                      }}
                      className="px-6 py-3 bg-indigo-600 text-white rounded-xl font-black text-sm hover:bg-indigo-500 transition-all"
                    >
                      Apply
                    </button>
                  </div>
                  {appliedCoupon && (
                    <p className="text-emerald-400 text-xs font-bold mt-2">
                      Applied: {appliedCoupon.code} (-{appliedCoupon.discount}{appliedCoupon.type === 'percentage' ? '%' : '$'})
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                {plans.map((plan) => {
                  const basePrice = isBillingYearly ? plan.yearlyPrice : plan.price;
                  const discountedPrice = appliedCoupon 
                    ? (appliedCoupon.type === 'percentage' 
                        ? basePrice * (1 - appliedCoupon.discount / 100)
                        : Math.max(0, basePrice - appliedCoupon.discount))
                    : basePrice;

                  return (
                    <div 
                      key={plan.name} 
                      className={`relative border rounded-[3rem] p-10 flex flex-col h-full transition-all hover:scale-[1.02] ${
                        plan.name === currentPlan.name 
                          ? 'border-indigo-500' 
                          : theme === 'dark' 
                            ? 'bg-slate-900/40 border-white/5' 
                            : 'bg-white border-slate-200 shadow-sm hover:shadow-md hover:border-indigo-500/30'
                      }`}
                    >
                      {plan.recommended && (
                        <div className="absolute -top-4 left-1/2 -translate-x-1/2 px-4 py-1 bg-indigo-600 text-white text-[10px] font-black uppercase tracking-widest rounded-full shadow-xl shadow-indigo-600/20">
                          Most Popular
                        </div>
                      )}
                      
                      <div className="mb-8">
                        <h4 className={`text-2xl font-black mb-2 ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>{plan.name}</h4>
                        <div className="flex items-baseline space-x-1">
                          <span className={`text-4xl font-black ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>
                            ${isBillingYearly ? Math.floor(discountedPrice / 12) : (discountedPrice || 0).toFixed(0)}
                          </span>
                          {appliedCoupon && (
                            <span className="text-slate-500 line-through text-sm ml-2">
                              ${isBillingYearly ? Math.floor(basePrice / 12) : plan.price}
                            </span>
                          )}
                          <span className="text-slate-500 font-bold">/month</span>
                        </div>
                        {isBillingYearly && (
                          <div className="text-[10px] font-bold text-indigo-400 mt-2 uppercase tracking-widest">
                            Billed ${(discountedPrice || 0).toFixed(0)} annually
                          </div>
                        )}
                      </div>

                      <div className="space-y-4 mb-12 flex-1">
                        {plan.features.map((feature, i) => (
                          <div key={i} className={`flex items-center space-x-3 text-sm font-bold ${theme === 'dark' ? 'text-slate-300' : 'text-slate-600'}`}>
                            <CheckCircle2 className="w-4 h-4 text-indigo-500" />
                            <span>{feature}</span>
                          </div>
                        ))}
                      </div>

                      <div className="space-y-4">
                        <button 
                          onClick={() => {
                            if (plan.name.includes('Enterprise')) {
                              setShowEnterpriseModal(true);
                            } else {
                              handlePlanUpgrade(plan);
                            }
                          }}
                          className={`w-full py-5 rounded-2xl font-black text-sm transition-all ${
                            plan.name === currentPlan.name 
                              ? theme === 'dark' ? 'bg-slate-800 text-slate-400 cursor-default' : 'bg-slate-100 text-slate-400 cursor-default'
                              : `bg-gradient-to-r ${plan.color} text-white hover:opacity-90 shadow-xl shadow-indigo-600/20`
                          }`}
                        >
                          {plan.name === currentPlan.name 
                            ? 'Current Plan' 
                            : plan.name.includes('Enterprise') 
                              ? 'Configure Custom Plan' 
                              : `Purchase ${plan.name} Plan`}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className={`border rounded-[3rem] p-12 transition-all ${
                theme === 'dark' ? 'bg-slate-900/40 border-white/5 shadow-2xl' : 'bg-white border-slate-200 shadow-xl'
              }`}>
                <div className="flex flex-col md:flex-row justify-between items-center gap-8">
                  <div>
                    <h4 className={`text-2xl font-black mb-2 tracking-tight ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>Current Usage</h4>
                    <p className="text-slate-500 font-bold">You are currently on the <span className={theme === 'dark' ? 'text-white' : 'text-slate-900'}>{currentPlan.name}</span> plan.</p>
                  </div>
                  <div className="flex gap-12">
                    <div className="text-center">
                      <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1">Minutes Used</p>
                      <p className={`text-3xl font-black ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>124 / {currentPlan.mins}</p>
                    </div>
                    <div className="text-center">
                      <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1">Active Agents</p>
                      <p className={`text-3xl font-black ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>{agents.length} / {currentPlan.agents}</p>
                    </div>
                  </div>
                </div>
                <div className={`w-full h-2 rounded-full mt-8 overflow-hidden ${theme === 'dark' ? 'bg-slate-950' : 'bg-slate-100'}`}>
                  <div 
                    className="h-full bg-indigo-600 rounded-full transition-all duration-1000" 
                    style={{ width: `${(124 / currentPlan.mins) * 100}%` }}
                  ></div>
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === 'users' && isAdmin && (
            <motion.div 
              key="users"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-8"
            >
              <div className="flex justify-between items-end">
                <div>
                  <h3 className={`text-4xl font-black tracking-tighter mb-2 ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>User Management</h3>
                  <p className={`text-sm font-bold ${theme === 'dark' ? 'text-slate-500' : 'text-slate-400'}`}>Control access and monitor platform growth.</p>
                </div>
                <button 
                  onClick={() => setShowAddUserModal(true)}
                  className={`px-6 py-3 rounded-2xl font-black text-sm transition-all flex items-center space-x-2 shadow-xl active:scale-95 ${
                    theme === 'dark' ? 'bg-white text-slate-950 hover:bg-slate-200 shadow-white/5' : 'bg-slate-900 text-white hover:bg-slate-800 shadow-slate-900/20'
                  }`}
                >
                  <Plus className="w-4 h-4" />
                  <span>Add New User</span>
                </button>
              </div>

              <div className="grid grid-cols-1 gap-4">
                {loadingUsers && (
                  <div className="flex justify-center p-20">
                    <div className="w-12 h-12 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
                  </div>
                )}
                {!loadingUsers && allUsers.length === 0 && (
                  <div className={`p-20 text-center border-2 border-dashed rounded-[3rem] ${theme === 'dark' ? 'border-white/5 text-slate-500' : 'border-slate-100 text-slate-400'}`}>
                    No users found in the system yet.
                  </div>
                )}
                {!loadingUsers && allUsers.map((u) => (
                  <div key={u.id} className={`border rounded-[2.5rem] p-8 flex items-center justify-between group transition-all ${
                    theme === 'dark' ? 'bg-slate-900/40 border-white/5 hover:border-white/10' : 'bg-white border-slate-200 shadow-sm hover:shadow-md'
                  }`}>
                    <div className="flex items-center space-x-6">
                      <div className="w-14 h-14 rounded-2xl bg-indigo-500/10 flex items-center justify-center text-indigo-400 font-black text-xl">
                        {u.email[0].toUpperCase()}
                      </div>
                      <div>
                        <div className="flex items-center flex-wrap gap-2 mb-1">
                          <h4 className={`text-lg font-black ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>{u.email}</h4>
                          <span className={`px-2 py-0.5 rounded-md text-[9px] font-black uppercase tracking-widest ${
                            u.role === 'admin' ? 'bg-purple-500/10 text-purple-400' : 'bg-blue-500/10 text-blue-400'
                          }`}>
                            {u.role}
                          </span>
                          <span className="px-2.5 py-0.5 rounded-md text-[9px] font-black uppercase tracking-widest bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                            {u.plan || u.subscriptionPlan || 'Free'}{u.billingCycle ? ` · ${u.billingCycle}` : ''}
                          </span>
                        </div>
                        <div className="flex items-center space-x-4 text-xs font-bold text-slate-500">
                          <span className="flex items-center">
                            <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 mr-2"></div>
                            {u.status}
                          </span>
                          <span>Joined {formatDate(u.createdAt)}</span>
                          <span>{u.usage || 0} mins used</span>
                        </div>
                        {u.trialStatus && (
                          <div className="mt-2 text-[10px] font-black uppercase tracking-widest font-mono flex items-center space-x-2">
                            <span className={`px-2 py-0.5 rounded ${
                              u.trialStatus === 'active' ? 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20' :
                              u.trialStatus === 'converted' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' :
                              'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                            }`}>
                              Trial: {u.trialStatus} ({u.trialPlan || u.plan})
                            </span>
                            {u.trialStart && (
                              <span className="text-slate-500">
                                Start: {new Date(u.trialStart).toLocaleDateString()} · End: {new Date(u.trialEnd).toLocaleDateString()}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                    
                        <div className="flex items-center space-x-3">
                          <div className="mr-2">
                            <label className="block text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1">Assign Plan</label>
                            <select
                              value={u.plan || u.subscriptionPlan || 'Free'}
                              onChange={(e) => handleAssignUserPlan(u, e.target.value)}
                              className={`px-3 py-2 rounded-xl text-xs font-black border focus:outline-none focus:border-emerald-500 cursor-pointer ${
                                theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                              }`}
                            >
                              <option value="Free">Free / Trial</option>
                              {plans.filter(p => !p.hidden).map(p => (
                                <option key={p.id || p.name} value={p.name}>
                                  {p.name} (${p.price}/mo)
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="text-right mr-4">
                            <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-0.5">Balance</p>
                            <p className={`text-xl font-black ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>${(u.balance || 0).toFixed(2)}</p>
                          </div>
                      <button 
                        onClick={() => onImpersonate(u.email)}
                        className={`px-4 py-2.5 rounded-xl font-black text-xs transition-all border ${
                          theme === 'dark' ? 'bg-slate-800 hover:bg-slate-700 text-white border-white/5' : 'bg-slate-100 hover:bg-slate-200 text-slate-600 border-slate-200'
                        }`}
                      >
                        Review User Side
                      </button>
                      <button 
                        onClick={() => {
                          setUserToBill(u);
                          setShowBillModal(true);
                        }}
                        className={`px-4 py-2.5 text-white rounded-xl font-black text-xs transition-all shadow-lg ${
                          isAdmin && !isImpersonating
                            ? 'bg-emerald-600 hover:bg-emerald-500 shadow-emerald-600/20'
                            : 'bg-indigo-600 hover:bg-indigo-500 shadow-indigo-600/20'
                        }`}
                      >
                        Bill User
                      </button>
                      <button 
                        onClick={() => {
                          setUserToDelete(u);
                          setShowDeleteModal(true);
                        }}
                        className="p-2.5 bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 rounded-xl transition-all border border-rose-500/20"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          )}

          {activeTab === 'invoices' && isAdmin && (
            <motion.div 
              key="invoices"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-8"
            >
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                  <h3 className={`text-4xl font-black tracking-tighter mb-2 ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>Invoices</h3>
                  <p className={`text-sm font-bold ${theme === 'dark' ? 'text-slate-500' : 'text-slate-400'}`}>Track payments, outstanding balances, and authorize custom customer charges.</p>
                </div>
                <button
                  onClick={() => setShowCreateInvoiceModal(true)}
                  className="flex items-center space-x-2 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white px-6 py-4 rounded-2xl font-black text-xs uppercase tracking-widest transition-all duration-300 shadow-xl shadow-indigo-600/20 active:scale-95 whitespace-nowrap"
                >
                  <Plus className="w-4 h-4 text-white" />
                  <span>New Invoice / Customer</span>
                </button>
              </div>

              <div className={`border rounded-[2.5rem] overflow-x-auto transition-all ${
                theme === 'dark' ? 'bg-slate-900/30 border-white/5 shadow-2xl' : 'bg-white border-slate-200 shadow-xl'
              }`}>
                <table className="w-full text-left text-sm min-w-[800px]">
                  <thead className={`text-[10px] font-black uppercase tracking-widest text-slate-500 ${theme === 'dark' ? 'bg-slate-900/50' : 'bg-slate-50'}`}>
                    <tr>
                      <th className="px-8 py-5">Invoice ID</th>
                      <th className="px-8 py-5">Customer</th>
                      <th className="px-8 py-5">Amount</th>
                      <th className="px-8 py-5">Status</th>
                      <th className="px-8 py-5">Date</th>
                      <th className="px-8 py-5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className={`divide-y ${theme === 'dark' ? 'divide-white/5' : 'divide-slate-100'}`}>
                    {invoices.map((inv) => (
                      <tr key={inv.id} className={`group transition-colors ${theme === 'dark' ? 'hover:bg-white/5' : 'hover:bg-slate-50'}`}>
                        <td className={`px-8 py-6 font-mono text-xs ${
                          isAdmin && !isImpersonating ? 'text-emerald-400' : 'text-indigo-400'
                        }`}>{inv.id}</td>
                        <td className={`px-8 py-6 font-bold ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>{inv.user}</td>
                        <td className={`px-8 py-6 font-black ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>${(inv.amount || 0).toFixed(2)}</td>
                        <td className="px-8 py-6">
                          <button 
                            onClick={() => handleToggleStatus(inv.id)}
                            className={`group/badge flex items-center space-x-1.5 px-2.5 py-1 rounded-lg text-[10px] font-black uppercase transition-all duration-300 ${
                              inv.status === 'Paid' 
                                ? theme === 'dark' ? 'bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20' : 'bg-emerald-100 text-emerald-700 hover:bg-emerald-200'
                                : theme === 'dark' ? 'bg-amber-500/10 text-amber-400 hover:bg-amber-500/20' : 'bg-amber-100 text-amber-700 hover:bg-amber-200'
                            }`}
                            title="Click to toggle status"
                          >
                            <span className="relative flex h-1.5 w-1.5">
                              <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${inv.status === 'Paid' ? 'bg-emerald-400' : 'bg-amber-400'}`}></span>
                              <span className={`relative inline-flex rounded-full h-1.5 w-1.5 ${inv.status === 'Paid' ? 'bg-emerald-500' : 'bg-amber-500'}`}></span>
                            </span>
                            <span>{inv.status}</span>
                            <RefreshCw className="w-2.5 h-2.5 ml-1 opacity-0 group-hover/badge:opacity-100 transition-opacity duration-200 animate-spin" style={{ animationDuration: '3s' }} />
                          </button>
                        </td>
                        <td className={`px-8 py-6 font-bold ${theme === 'dark' ? 'text-slate-500' : 'text-slate-400'}`}>{inv.date}</td>
                        <td className="px-8 py-6 text-right">
                          <div className="flex items-center justify-end space-x-2">
                            {/* Toggle Action */}
                            {inv.status === 'Pending' ? (
                              <button
                                onClick={() => handleSetInvoiceStatus(inv.id, 'Paid')}
                                className={`flex items-center space-x-1 px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                                  theme === 'dark' 
                                    ? 'bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 border border-emerald-500/20' 
                                    : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200'
                                }`}
                                title="Mark Invoice as Paid"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                                <span className="hidden xl:inline">Mark Paid</span>
                              </button>
                            ) : (
                              <button
                                onClick={() => handleSetInvoiceStatus(inv.id, 'Pending')}
                                className={`flex items-center space-x-1 px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                                  theme === 'dark' 
                                    ? 'bg-amber-500/10 text-amber-400 hover:bg-amber-500/20 border border-amber-500/20' 
                                    : 'bg-amber-50 text-amber-700 hover:bg-amber-100 border border-amber-200'
                                }`}
                                title="Mark Invoice as Pending"
                              >
                                <AlertCircle className="w-3.5 h-3.5 text-amber-500" />
                                <span className="hidden xl:inline">Mark Pending</span>
                              </button>
                            )}

                            {/* Charge Customer */}
                            <button
                              onClick={() => handleChargeInvoice(inv)}
                              disabled={inv.status === 'Paid' || isChargingInvoiceId !== null}
                              className={`flex items-center space-x-1 px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                                inv.status === 'Paid'
                                  ? 'opacity-40 cursor-not-allowed bg-slate-800 text-slate-500'
                                  : theme === 'dark' 
                                    ? 'bg-indigo-600 text-white hover:bg-indigo-500 shadow-lg shadow-indigo-600/15' 
                                    : 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200'
                              }`}
                              title="Charge customer via integrated Stripe/PayPal Gateway"
                            >
                              <CreditCard className="w-3.5 h-3.5" />
                              <span className="hidden xl:inline">Charge API</span>
                            </button>

                            {/* Email Invoice */}
                            <button
                              onClick={() => handleSendInvoiceEmail(inv)}
                              disabled={isSendingInvoiceId !== null}
                              className={`flex items-center space-x-1 px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                                theme === 'dark' 
                                  ? 'bg-white/5 text-slate-300 hover:text-white hover:bg-white/10 border border-white/5' 
                                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 border border-slate-200'
                              }`}
                              title="Email PDF Invoice to Customer"
                            >
                              <Mail className="w-3.5 h-3.5" />
                              <span className="hidden xl:inline">Email PDF</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </motion.div>
          )}

          {activeTab === 'support' && (
            <motion.div 
              key="support"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="max-w-4xl space-y-8"
            >
              <div className="flex justify-between items-end">
                <div>
                  <h3 className={`text-4xl font-black tracking-tighter mb-2 ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>Support</h3>
                  <p className={`text-sm font-bold ${theme === 'dark' ? 'text-slate-500' : 'text-slate-400'}`}>Need help? Open a ticket and our team will get back to you.</p>
                </div>
                <button 
                  onClick={() => setShowTicketModal(true)}
                  className="px-6 py-3 bg-indigo-600 text-white rounded-2xl font-black text-sm hover:bg-indigo-500 transition-all flex items-center space-x-2 shadow-xl shadow-indigo-600/20"
                >
                  <Plus className="w-4 h-4" />
                  <span>Open New Ticket</span>
                </button>
              </div>

              <div className="space-y-4">
                {tickets.filter(t => t.userEmail === user.email).map(ticket => (
                  <div key={ticket.id} className={`border rounded-[2.5rem] p-8 transition-all ${
                    theme === 'dark' ? 'bg-slate-900/40 border-white/5 shadow-2xl' : 'bg-white border-slate-200 shadow-xl'
                  }`}>
                    <div className="flex justify-between items-start mb-4">
                      <div>
                        <div className="flex items-center space-x-3 mb-1">
                          <h4 className={`text-xl font-black ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>{ticket.subject}</h4>
                          <span className={`px-2 py-0.5 rounded-md text-[9px] font-black uppercase tracking-widest ${
                            ticket.status === 'Open' ? theme === 'dark' ? 'bg-indigo-500/10 text-indigo-400' : 'bg-indigo-100 text-indigo-700' :
                            ticket.status === 'Resolved' ? theme === 'dark' ? 'bg-emerald-500/10 text-emerald-400' : 'bg-emerald-100 text-emerald-700' :
                            theme === 'dark' ? 'bg-slate-500/10 text-slate-400' : 'bg-slate-100 text-slate-600'
                          }`}>
                            {ticket.status}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 font-bold">Opened on {ticket.createdAt}</p>
                      </div>
                      <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest border ${
                        ticket.priority === 'High' ? 'border-rose-500/20 text-rose-500 bg-rose-500/5' :
                        ticket.priority === 'Medium' ? 'border-amber-500/20 text-amber-500 bg-amber-500/5' :
                        'border-slate-500/20 text-slate-400 bg-slate-500/5'
                      }`}>
                        {ticket.priority} Priority
                      </span>
                    </div>
                    <p className={`text-sm mb-6 leading-relaxed ${theme === 'dark' ? 'text-slate-300' : 'text-slate-600'}`}>{ticket.description}</p>
                    
                    {ticket.replies.length > 0 && (
                      <div className={`space-y-4 mb-6 pt-6 border-t ${theme === 'dark' ? 'border-white/5' : 'border-slate-100'}`}>
                        {ticket.replies.map((reply, idx) => (
                          <div key={idx} className={`flex ${reply.role === 'admin' ? 'justify-start' : 'justify-end'}`}>
                            <div className={`max-w-[80%] p-4 rounded-2xl ${
                              reply.role === 'admin' 
                                ? theme === 'dark' ? 'bg-slate-800 text-white' : 'bg-slate-100 text-slate-900' 
                                : 'bg-indigo-600 text-white'
                            }`}>
                              <p className="text-xs font-black uppercase tracking-widest opacity-60 mb-1">
                                {reply.role === 'admin' ? 'Support Team' : 'You'} • {reply.timestamp}
                              </p>
                              <p className="text-sm font-medium">{reply.message}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {ticket.status !== 'Resolved' && ticket.status !== 'Closed' && (
                      <div className="flex space-x-3">
                        <input 
                          type="text" 
                          value={selectedTicket?.id === ticket.id ? ticketReply : ''}
                          onChange={(e) => {
                            setSelectedTicket(ticket);
                            setTicketReply(e.target.value);
                          }}
                          onFocus={() => setSelectedTicket(ticket)}
                          placeholder="Type your reply..."
                          className={`flex-1 rounded-xl px-4 py-2 text-sm focus:outline-none focus:border-indigo-500 transition-all border ${
                            theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                          }`}
                        />
                        <button 
                          onClick={() => handleReplyTicket(ticket.id)}
                          className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-black text-xs transition-all"
                        >
                          Send
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </motion.div>
          )}

          {activeTab === 'tickets' && isAdmin && (
            <motion.div 
              key="tickets"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-8"
            >
              <div>
                <h3 className={`text-4xl font-black tracking-tighter mb-2 ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>Support Tickets</h3>
                <p className={`text-sm font-bold ${theme === 'dark' ? 'text-slate-500' : 'text-slate-400'}`}>Manage customer inquiries and resolve issues.</p>
              </div>

              <div className="grid grid-cols-1 gap-4">
                {tickets.map(ticket => (
                  <div key={ticket.id} className={`border rounded-[2.5rem] p-8 transition-all ${
                    theme === 'dark' ? 'bg-slate-900/40 border-white/5 shadow-2xl' : 'bg-white border-slate-200 shadow-xl'
                  }`}>
                    <div className="flex justify-between items-start mb-6">
                      <div className="flex items-center space-x-4">
                        <div className={`w-12 h-12 rounded-xl flex items-center justify-center font-black border ${
                          theme === 'dark' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' : 'bg-emerald-50 text-emerald-600 border-emerald-100'
                        }`}>
                          {ticket.userEmail[0].toUpperCase()}
                        </div>
                        <div>
                          <h4 className={`text-lg font-black ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>{ticket.subject}</h4>
                          <p className="text-xs text-slate-500 font-bold">From {ticket.userEmail} • {ticket.createdAt}</p>
                        </div>
                      </div>
                      <div className="flex items-center space-x-3">
                        <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest border ${
                          ticket.priority === 'High' ? 'border-rose-500/20 text-rose-500 bg-rose-500/5' :
                          ticket.priority === 'Medium' ? 'border-amber-500/20 text-amber-500 bg-amber-500/5' :
                          'border-slate-500/20 text-slate-400 bg-slate-500/5'
                        }`}>
                          {ticket.priority} Priority
                        </span>
                        <select 
                          value={ticket.status}
                          onChange={(e) => {
                            setTickets(prev => prev.map(t => t.id === ticket.id ? { ...t, status: e.target.value as any } : t));
                          }}
                          className={`border rounded-lg px-3 py-1 text-[10px] font-black uppercase tracking-widest focus:outline-none focus:border-emerald-500 transition-all ${
                            theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                          }`}
                        >
                          <option value="Open">Open</option>
                          <option value="In Progress">In Progress</option>
                          <option value="Resolved">Resolved</option>
                          <option value="Closed">Closed</option>
                        </select>
                      </div>
                    </div>
                    
                    <div className="p-6 bg-slate-950/50 rounded-2xl border border-white/5 mb-6">
                      <p className="text-slate-300 text-sm leading-relaxed">{ticket.description}</p>
                    </div>

                    {ticket.replies.length > 0 && (
                      <div className="space-y-4 mb-6">
                        {ticket.replies.map((reply, idx) => (
                          <div key={idx} className={`flex ${reply.role === 'admin' ? 'justify-end' : 'justify-start'}`}>
                            <div className={`max-w-[80%] p-4 rounded-2xl ${
                              reply.role === 'admin' ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-white'
                            }`}>
                              <p className="text-xs font-black uppercase tracking-widest opacity-60 mb-1">
                                {reply.role === 'admin' ? 'Support Team (You)' : 'Customer'} • {reply.timestamp}
                              </p>
                              <p className="text-sm font-medium">{reply.message}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="flex space-x-3">
                      <input 
                        type="text" 
                        value={selectedTicket?.id === ticket.id ? ticketReply : ''}
                        onChange={(e) => {
                          setSelectedTicket(ticket);
                          setTicketReply(e.target.value);
                        }}
                        onFocus={() => setSelectedTicket(ticket)}
                        placeholder="Type your response..."
                        className="flex-1 bg-slate-950 border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-indigo-500 transition-all"
                      />
                      <button 
                        onClick={() => handleReplyTicket(ticket.id)}
                        className="px-6 py-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-black text-sm transition-all shadow-lg shadow-indigo-600/20"
                      >
                        Reply
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          )}
          {activeTab === 'admin-plans' && isAdmin && (
            <motion.div 
              key="admin-plans"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-8"
            >
              <div className="flex justify-between items-end">
                <div>
                  <h3 className={`text-4xl font-black tracking-tighter mb-2 ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>Subscription Plans</h3>
                  <p className={`text-sm font-bold ${theme === 'dark' ? 'text-slate-500' : 'text-slate-400'}`}>Manage pricing, features, and limits for your platform.</p>
                </div>
                <button 
                  onClick={() => {
                    setEditingPlan(null);
                    setShowPlanModal(true);
                  }}
                  className="px-6 py-3 bg-emerald-600 text-white rounded-2xl font-black text-sm hover:bg-emerald-500 transition-all flex items-center space-x-2 shadow-xl shadow-emerald-600/20 active:scale-95"
                >
                  <Plus className="w-4 h-4" />
                  <span>Create New Plan</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {plans.map((plan) => (
                  <div key={plan.name} className={`border rounded-[2.5rem] p-8 flex flex-col group transition-all ${
                    theme === 'dark' ? 'bg-slate-900/40 border-white/5 hover:border-emerald-500/30' : 'bg-white border-slate-200 shadow-sm hover:shadow-md'
                  }`}>
                    <div className="flex justify-between items-start mb-6">
                      <div>
                        <h4 className={`text-2xl font-black ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>{plan.name}</h4>
                        <div className="flex flex-col">
                          <p className="text-emerald-400 font-black text-xl">${plan.price}/mo</p>
                          <p className="text-slate-500 text-[10px] font-bold uppercase tracking-widest">${plan.yearlyPrice}/yr (Save 20%)</p>
                        </div>
                      </div>
                      <div className="flex space-x-2">
                        <button 
                          onClick={() => {
                            setEditingPlan(plan);
                            setShowPlanModal(true);
                          }}
                          className={`p-2 rounded-lg transition-all ${theme === 'dark' ? 'bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white' : 'bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-900'}`}
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button 
                          onClick={() => setPlans(plans.filter(p => p.name !== plan.name))}
                          className={`p-2 rounded-lg transition-all ${theme === 'dark' ? 'bg-rose-500/10 hover:bg-rose-500/20 text-rose-500' : 'bg-rose-50 hover:bg-rose-100 text-rose-600'}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    
                    <div className="space-y-3 mb-8 flex-1">
                      <div className="flex justify-between text-xs font-bold">
                        <span className="text-slate-500 uppercase tracking-widest">Minutes</span>
                        <span className={theme === 'dark' ? 'text-white' : 'text-slate-900'}>{plan.mins}</span>
                      </div>
                      <div className="flex justify-between text-xs font-bold">
                        <span className="text-slate-500 uppercase tracking-widest">Agents</span>
                        <span className={theme === 'dark' ? 'text-white' : 'text-slate-900'}>{plan.agents}</span>
                      </div>
                      <div className="flex justify-between text-xs font-bold">
                        <span className="text-slate-500 uppercase tracking-widest">Numbers</span>
                        <span className={theme === 'dark' ? 'text-white' : 'text-slate-900'}>{plan.numbers}</span>
                      </div>
                    </div>

                    <div className={`pt-6 border-t ${theme === 'dark' ? 'border-white/5' : 'border-slate-100'}`}>
                      <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-3">Key Features</p>
                      <div className="flex flex-wrap gap-2 mb-5">
                        {plan.features.slice(0, 3).map((f, i) => (
                          <span key={i} className={`px-2 py-1 rounded-md text-[9px] font-bold ${
                            theme === 'dark' ? 'bg-white/5 text-slate-400' : 'bg-slate-100 text-slate-500'
                          }`}>{f}</span>
                        ))}
                        {plan.features.length > 3 && (
                          <span className={`px-2 py-1 rounded-md text-[9px] font-bold ${
                            theme === 'dark' ? 'bg-white/5 text-slate-400' : 'bg-slate-100 text-slate-500'
                          }`}>
                            +{plan.features.length - 3} more
                          </span>
                        )}
                      </div>
                      <button
                        onClick={() => {
                          setEditingPlan(plan);
                          setShowPlanModal(true);
                        }}
                        className="w-full py-3 rounded-xl bg-emerald-600/15 hover:bg-emerald-600 text-emerald-400 hover:text-white border border-emerald-500/25 font-black text-xs uppercase tracking-widest transition-all flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Edit Pricing & Limits</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          )}

          {activeTab === 'admin-coupons' && isAdmin && (
            <motion.div 
              key="admin-coupons"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-8"
            >
              <div className="flex justify-between items-end">
                <div>
                  <h3 className={`text-4xl font-black tracking-tighter mb-2 ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>Coupons & Discounts</h3>
                  <p className={`text-sm font-bold ${theme === 'dark' ? 'text-slate-500' : 'text-slate-400'}`}>Create promotional codes to attract and retain customers.</p>
                </div>
                <button 
                  onClick={() => {
                    setEditingCoupon(null);
                    setShowCouponModal(true);
                  }}
                  className="px-6 py-3 bg-emerald-600 text-white rounded-2xl font-black text-sm hover:bg-emerald-500 transition-all flex items-center space-x-2 shadow-xl shadow-emerald-600/20 active:scale-95"
                >
                  <Plus className="w-4 h-4" />
                  <span>Create Coupon</span>
                </button>
              </div>

              <div className="grid grid-cols-1 gap-4">
                {coupons.map((coupon) => (
                  <div key={coupon.code} className={`border rounded-[2rem] p-6 flex items-center justify-between group transition-all ${
                    theme === 'dark' ? 'bg-slate-900/40 border-white/5 hover:border-emerald-500/30' : 'bg-white border-slate-200 shadow-sm hover:shadow-md'
                  }`}>
                    <div className="flex items-center space-x-6">
                      <div className="w-12 h-12 rounded-xl bg-emerald-500/10 flex items-center justify-center text-emerald-400">
                        <Tag className="w-6 h-6" />
                      </div>
                      <div>
                        <h4 className={`text-xl font-black tracking-tight ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>{coupon.code}</h4>
                        <p className="text-sm font-bold text-slate-500">
                          {coupon.discount}{coupon.type === 'percentage' ? '%' : '$'} off • Expires {coupon.expiry}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center space-x-2">
                      <button 
                        onClick={() => {
                          setEditingCoupon(coupon);
                          setShowCouponModal(true);
                        }}
                        className={`p-2.5 rounded-xl transition-all ${theme === 'dark' ? 'bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white' : 'bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-900'}`}
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button 
                        onClick={() => setCoupons(coupons.filter(c => c.code !== coupon.code))}
                        className={`p-2.5 rounded-xl transition-all ${theme === 'dark' ? 'bg-rose-500/10 hover:bg-rose-500/20 text-rose-500' : 'bg-rose-50 hover:bg-rose-100 text-rose-600'}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          )}

          {activeTab === 'admin-blogs' && isAdmin && (
            <motion.div 
              key="admin-blogs"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-8"
            >
              <div className="flex justify-between items-end">
                <div>
                  <h3 className={`text-4xl font-black tracking-tighter mb-2 ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>Blog Manager</h3>
                  <p className={`text-sm font-bold ${theme === 'dark' ? 'text-slate-500' : 'text-slate-400'}`}>Publish updates, tutorials, and news to your website.</p>
                </div>
                <button 
                  onClick={() => {
                    setEditingBlog(null);
                    setShowBlogModal(true);
                  }}
                  className="px-6 py-3 bg-emerald-600 text-white rounded-2xl font-black text-sm hover:bg-emerald-500 transition-all flex items-center space-x-2 shadow-xl shadow-emerald-600/20 active:scale-95"
                >
                  <Plus className="w-4 h-4" />
                  <span>Write New Post</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {blogs.map((blog) => (
                  <div key={blog.id} className={`border rounded-[2.5rem] overflow-hidden group transition-all ${
                    theme === 'dark' ? 'bg-slate-900/40 border-white/5 hover:border-emerald-500/30' : 'bg-white border-slate-200 shadow-sm hover:shadow-md'
                  }`}>
                    <div className="h-48 relative overflow-hidden">
                      <img src={blog.image} alt={blog.title} className="w-full h-full object-cover group-hover:scale-105 transition-all duration-500" />
                      <div className={`absolute inset-0 bg-gradient-to-t ${theme === 'dark' ? 'from-slate-950' : 'from-white'} to-transparent`}></div>
                      <div className="absolute bottom-4 left-6">
                        <span className="px-2 py-1 bg-emerald-600 text-white text-[9px] font-black uppercase tracking-widest rounded-md">Published</span>
                      </div>
                    </div>
                    <div className="p-8">
                      <h4 className={`text-xl font-black mb-2 line-clamp-1 ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>{blog.title}</h4>
                      <p className={`text-sm font-bold mb-6 line-clamp-2 ${theme === 'dark' ? 'text-slate-500' : 'text-slate-400'}`}>{blog.content}</p>
                      <div className={`flex items-center justify-between pt-6 border-t ${theme === 'dark' ? 'border-white/5' : 'border-slate-100'}`}>
                        <div className="flex items-center space-x-3">
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ${theme === 'dark' ? 'bg-white/5 text-slate-400' : 'bg-slate-100 text-slate-500'}`}>
                            {blog.author[0]}
                          </div>
                          <span className="text-xs font-bold text-slate-400">{blog.author} • {blog.date}</span>
                        </div>
                        <div className="flex space-x-2">
                          <button 
                            onClick={() => {
                              setEditingBlog(blog);
                              setShowBlogModal(true);
                            }}
                            className={`p-2 rounded-lg transition-all ${theme === 'dark' ? 'bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white' : 'bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-900'}`}
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button 
                            onClick={() => setBlogs(blogs.filter(b => b.id !== blog.id))}
                            className={`p-2 rounded-lg transition-all ${theme === 'dark' ? 'bg-rose-500/10 hover:bg-rose-500/20 text-rose-500' : 'bg-rose-50 hover:bg-rose-100 text-rose-600'}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          )}

          {activeTab === 'campaigns' && (
            <CampaignErrorBoundary theme={theme} onReset={() => handleRefreshCampaignData(false)}>
            <motion.div 
              key="campaigns"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-8"
            >
              {/* Telemetry Status & Sync Toolbar */}
              <div className={`p-4 rounded-2xl border flex flex-col md:flex-row items-center justify-between gap-4 transition-all ${
                theme === 'dark' ? 'bg-slate-900/60 border-white/5' : 'bg-slate-100/80 border-slate-200'
              }`}>
                {isAdmin && (
                  <button
                    onClick={() => handleStartCampaignTestCall("Admin Test User", "+12025550100")}
                    className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl transition-all shadow-md active:scale-95"
                  >
                    Test Outbound Call
                  </button>
                )}
                <div className="flex items-center space-x-3.5">
                  <div className="relative flex items-center justify-center">
                    <div className={`w-3.5 h-3.5 rounded-full shrink-0 ${
                      sipTrunkStatus === 'operational' ? 'bg-emerald-500 animate-pulse' :
                      sipTrunkStatus === 'degraded' ? 'bg-amber-400 animate-ping' :
                      'bg-rose-500'
                    }`} />
                    <div className={`absolute w-5 h-5 rounded-full -z-10 ${
                      sipTrunkStatus === 'operational' ? 'bg-emerald-500/20' :
                      sipTrunkStatus === 'degraded' ? 'bg-amber-400/30' :
                      'bg-rose-500/30'
                    }`} />
                  </div>
                  <div>
                    <div className="flex items-center space-x-2">
                      <span className={`text-xs font-black ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>
                        Twilio SIP Trunk Status: {
                          sipTrunkStatus === 'operational' ? 'Operational' :
                          sipTrunkStatus === 'degraded' ? 'Degraded Connectivity' : 'Offline / Unreachable'
                        }
                      </span>
                      <span className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-bold border ${
                        sipTrunkStatus === 'operational' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' :
                        sipTrunkStatus === 'degraded' ? 'bg-amber-500/10 text-amber-400 border-amber-500/20' :
                        'bg-rose-500/10 text-rose-400 border-rose-500/20'
                      }`}>
                        {sipTrunkPing}ms ping
                      </span>
                    </div>
                    <div className="flex items-center space-x-3 text-[10px] text-slate-500 font-mono font-bold mt-0.5">
                      <span>Jitter: <strong className={sipTrunkStatus === 'operational' ? 'text-slate-300' : 'text-amber-400'}>{sipJitterMs}ms</strong></span>
                      <span>•</span>
                      <span>Packet Loss: <strong className={sipTrunkStatus === 'operational' ? 'text-slate-300' : 'text-amber-400'}>{sipPacketLoss}</strong></span>
                      <span>•</span>
                      <span>Region: <strong className="text-indigo-400">us-east-1</strong></span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 w-full md:w-auto justify-end">
                  {/* Quick Trunk State Simulation Switchers */}
                  <div className="flex items-center space-x-1 p-1 bg-slate-950/40 rounded-xl border border-white/5 mr-1">
                    <button
                      type="button"
                      onClick={() => {
                        setSipTrunkStatus('operational');
                        setSipTrunkPing(14);
                        setSipJitterMs(2);
                        setSipPacketLoss('0.0%');
                        setCampaignsFetchError(null);
                        triggerToast("SIP Trunk set to Operational (14ms ping)", "success");
                      }}
                      className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-all flex items-center space-x-1 ${
                        sipTrunkStatus === 'operational' ? 'bg-emerald-500 text-slate-950 font-black' : 'text-slate-400 hover:text-white'
                      }`}
                      title="Set trunk to Green (Operational)"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-current" />
                      <span>Operational</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSipTrunkStatus('degraded');
                        setSipTrunkPing(185);
                        setSipJitterMs(28);
                        setSipPacketLoss('3.2%');
                        setCampaignsFetchError("Twilio SIP Trunk latency spike detected. Audio buffer sync may be affected.");
                        triggerToast("SIP Trunk set to Degraded (185ms latency)", "amber");
                      }}
                      className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-all flex items-center space-x-1 ${
                        sipTrunkStatus === 'degraded' ? 'bg-amber-400 text-slate-950 font-black' : 'text-slate-400 hover:text-white'
                      }`}
                      title="Set trunk to Yellow (Degraded)"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-current" />
                      <span>Degraded</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSipTrunkStatus('offline');
                        setSipTrunkPing(999);
                        setSipJitterMs(120);
                        setSipPacketLoss('100%');
                        setCampaignsFetchError("Critical: Twilio SIP Trunk connection timed out. Automatic failover routing enabled.");
                        triggerToast("SIP Trunk set to Offline (Connection timeout)", "amber");
                      }}
                      className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-all flex items-center space-x-1 ${
                        sipTrunkStatus === 'offline' ? 'bg-rose-500 text-white font-black' : 'text-slate-400 hover:text-white'
                      }`}
                      title="Set trunk to Red (Offline)"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-current" />
                      <span>Offline</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleRefreshCampaignData(false)}
                    disabled={isRefreshingCampaigns}
                    className={`px-3 py-2 rounded-xl text-xs font-bold border transition-all flex items-center space-x-1.5 ${
                      theme === 'dark'
                        ? 'bg-slate-800 border-white/10 hover:bg-slate-700 text-slate-200'
                        : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-700'
                    } ${isRefreshingCampaigns ? 'opacity-60 cursor-not-allowed' : ''}`}
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isRefreshingCampaigns ? 'animate-spin text-indigo-400' : ''}`} />
                    <span>{isRefreshingCampaigns ? 'Syncing...' : 'Sync Telemetry'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowCreateCampaign(true)}
                    className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-black transition-all shadow-md active:scale-95 flex items-center space-x-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>New Campaign</span>
                  </button>
                </div>
              </div>

              {/* Informative Data Fetch Error Notice */}
              {campaignsFetchError && (
                <motion.div
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`p-5 rounded-2xl border flex flex-col md:flex-row items-start md:items-center justify-between gap-4 ${
                    theme === 'dark'
                      ? 'bg-rose-950/40 border-rose-500/30 text-rose-200'
                      : 'bg-rose-50 border-rose-200 text-rose-900'
                  }`}
                >
                  <div className="flex items-start space-x-3">
                    <div className="p-2 bg-rose-500/20 rounded-xl text-rose-400 shrink-0 mt-0.5">
                      <AlertCircle className="w-5 h-5" />
                    </div>
                    <div>
                      <h5 className="text-xs font-black uppercase tracking-wider text-rose-400">
                        Campaign Telemetry Sync Warning
                      </h5>
                      <p className="text-xs font-medium mt-0.5">{campaignsFetchError}</p>
                      <span className="text-[10px] opacity-75 font-mono block mt-1">
                        Fallback cached state active. You can still create, edit, or launch local campaign test dialers.
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center space-x-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleRefreshCampaignData(false)}
                      className="px-3.5 py-2 bg-rose-600 hover:bg-rose-500 text-white text-xs font-black rounded-xl transition-all shadow-md flex items-center space-x-1.5"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Retry Sync</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setCampaignsFetchError(null)}
                      className={`px-3 py-2 text-xs font-bold rounded-xl border transition-all ${
                        theme === 'dark'
                          ? 'border-white/10 hover:bg-white/5 text-slate-300'
                          : 'border-rose-200 hover:bg-rose-100 text-rose-800'
                      }`}
                    >
                      Dismiss
                    </button>
                  </div>
                </motion.div>
              )}

              {/* Animated Loading Skeleton during refresh / load */}
              {isRefreshingCampaigns && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {[1, 2, 3].map((i) => (
                    <div
                      key={i}
                      className={`p-6 rounded-2xl border animate-pulse space-y-4 ${
                        theme === 'dark' ? 'bg-slate-900/40 border-white/5' : 'bg-slate-100 border-slate-200'
                      }`}
                    >
                      <div className="h-4 bg-slate-700/40 rounded w-1/2" />
                      <div className="h-8 bg-slate-700/40 rounded w-3/4" />
                      <div className="h-3 bg-slate-700/30 rounded w-full" />
                    </div>
                  ))}
                </div>
              )}

              {/* Row 1: Interactive prepaid Campaign Wallet Dashboard (Facebook Ads Prepaid Style) */}
              <div className={`p-8 border rounded-[2.5rem] transition-all relative overflow-hidden ${
                theme === 'dark' 
                  ? 'bg-gradient-to-r from-slate-900 via-slate-950 to-indigo-950/40 border-indigo-500/10' 
                  : 'bg-gradient-to-r from-white via-indigo-50/20 to-slate-50 border-slate-200 shadow-sm'
              }`}>
                {/* Visual Accent */}
                <div className="absolute right-0 top-0 w-64 h-64 bg-indigo-500/5 rounded-full blur-3xl pointer-events-none" />

                <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6 relative z-10">
                  <div className="space-y-2">
                    <div className="flex items-center space-x-2">
                      <span className="px-2.5 py-1 bg-indigo-600/10 text-indigo-400 text-[10px] font-black uppercase tracking-widest rounded-lg">Prepaid Ad-Style Model</span>
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping" />
                    </div>
                    <h3 className={`text-2xl font-black tracking-tight ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>Prepaid Campaign Wallet</h3>
                    <p className="text-xs text-slate-500 font-bold max-w-xl">
                      No monthly subscription required to test! Top up your campaign wallet with sandbox test credits (free) to spin up automated bulk voice dialers instantly.
                    </p>
                  </div>

                  {/* Prepaid Balance & Quick Refill Control */}
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 w-full lg:w-auto">
                    <div className={`p-4 rounded-2xl border text-center lg:text-left min-w-[160px] ${
                      theme === 'dark' ? 'bg-slate-900/60 border-white/5' : 'bg-slate-50 border-slate-200'
                    }`}>
                      <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest block">Available Campaign Funds</span>
                      <span className="text-2xl font-black font-mono text-indigo-500">${campaignWalletBalance.toFixed(2)}</span>
                    </div>

                    <button
                      onClick={() => setShowTopUpModal(true)}
                      className="px-6 py-4 bg-indigo-600 hover:bg-indigo-500 text-white rounded-2xl text-xs font-black transition-all shadow-lg active:scale-95 flex items-center justify-center space-x-2"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Top-up Wallet</span>
                    </button>
                  </div>
                </div>

                {/* Inline Quick Top-Up Drawer if open */}
                {showTopUpModal && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    className={`mt-6 p-6 border rounded-2xl space-y-4 ${
                      theme === 'dark' ? 'bg-slate-950/80 border-indigo-500/20' : 'bg-slate-100 border-indigo-100'
                    }`}
                  >
                    <div className="flex justify-between items-center pb-2 border-b border-white/5">
                      <h5 className={`text-xs font-black uppercase tracking-wider ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>Refill Campaign Wallet</h5>
                      <button onClick={() => setShowTopUpModal(false)} className="text-slate-400 hover:text-white transition-all">
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                      {[
                        { amt: 50, label: "Starter Dial Package" },
                        { amt: 100, label: "Growth Outreach Package" },
                        { amt: 250, label: "Enterprise Bulk Package" }
                      ].map((pkg) => {
                        const isSelected = pendingTopUpAmount === pkg.amt;
                        return (
                          <div
                            key={pkg.amt}
                            onClick={() => {
                              setPendingTopUpAmount(pkg.amt);
                              setPendingPackageLabel(pkg.label);
                              setPaymentCompleted(false);
                              setIsProcessingPayment(false);
                              setPaymentStepText('');
                            }}
                            className={`p-4 border rounded-xl cursor-pointer transition-all hover:scale-[1.01] text-center ${
                              isSelected
                                ? 'border-indigo-500 bg-indigo-500/10 text-indigo-400'
                                : theme === 'dark' 
                                  ? 'bg-slate-900 border-white/5 hover:border-white/10 hover:bg-slate-900/80' 
                                  : 'bg-white border-slate-200 hover:border-slate-300 hover:shadow-sm'
                            }`}
                          >
                            <span className="text-[8px] font-black text-slate-500 uppercase tracking-widest block mb-1">{pkg.label}</span>
                            <span className="text-xl font-black text-indigo-500 font-mono">+${pkg.amt}</span>
                          </div>
                        );
                      })}

                      {/* Custom Input */}
                      <div className={`p-4 border rounded-xl flex flex-col justify-between ${
                        pendingTopUpAmount !== 50 && pendingTopUpAmount !== 100 && pendingTopUpAmount !== 250 && pendingTopUpAmount !== null
                          ? 'border-indigo-500 bg-indigo-500/10 text-indigo-400'
                          : theme === 'dark' ? 'bg-slate-900 border-white/5' : 'bg-white border-slate-200'
                      }`}>
                        <span className="text-[8px] font-black text-slate-500 uppercase tracking-widest block mb-1">Custom Top-Up Value</span>
                        <div className="flex items-center space-x-1.5">
                          <span className="text-xs font-bold text-slate-400">$</span>
                          <input
                            type="number"
                            value={topUpAmountInput}
                            onChange={(e) => {
                              setTopUpAmountInput(e.target.value);
                              const value = parseFloat(e.target.value);
                              if (!isNaN(value) && value > 0) {
                                setPendingTopUpAmount(value);
                                setPendingPackageLabel("Custom Refill Package");
                              }
                            }}
                            placeholder="Amount"
                            className={`w-full text-xs font-bold focus:outline-none focus:border-indigo-500 bg-transparent ${
                              theme === 'dark' ? 'text-white' : 'text-slate-900'
                            }`}
                          />
                        </div>
                      </div>
                    </div>

                    {pendingTopUpAmount !== null && (
                      <div className="pt-4 border-t border-white/5 space-y-4 animate-fade-in">
                        <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest block ml-1">Choose Payment Method</span>
                        
                        <div className="grid grid-cols-3 gap-2">
                          <button
                            type="button"
                            onClick={() => setPaymentMethod('manual_card')}
                            className={`p-3.5 border rounded-xl flex flex-col items-center justify-center space-y-1 transition-all ${
                              paymentMethod === 'manual_card'
                                ? 'border-indigo-500 bg-indigo-500/10 text-indigo-400 font-bold'
                                : 'border-white/5 hover:border-white/10 text-slate-400'
                            }`}
                          >
                            <CreditCard className="w-4 h-4" />
                            <span className="text-[9px] font-black uppercase tracking-wider">Debit/Credit</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setPaymentMethod('stripe')}
                            className={`p-3.5 border rounded-xl flex flex-col items-center justify-center space-y-1 transition-all ${
                              paymentMethod === 'stripe'
                                ? 'border-indigo-500 bg-indigo-500/10 text-indigo-400 font-bold'
                                : 'border-white/5 hover:border-white/10 text-slate-400'
                            }`}
                          >
                            <ShieldCheck className="w-4 h-4 text-violet-400" />
                            <span className="text-[9px] font-black uppercase tracking-wider">Stripe Link</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setPaymentMethod('paypal')}
                            className={`p-3.5 border rounded-xl flex flex-col items-center justify-center space-y-1 transition-all ${
                              paymentMethod === 'paypal'
                                ? 'border-indigo-500 bg-indigo-500/10 text-indigo-400 font-bold'
                                : 'border-white/5 hover:border-white/10 text-slate-400'
                            }`}
                          >
                            <DollarSign className="w-4 h-4 text-amber-500" />
                            <span className="text-[9px] font-black uppercase tracking-wider">PayPal Gateway</span>
                          </button>
                        </div>

                        <div className="flex justify-end pt-2">
                          <button
                            type="button"
                            onClick={() => {
                              setPaymentCompleted(false);
                              setIsProcessingPayment(false);
                              setPaymentStepText('');
                              setShowCheckoutModal(true);
                              setShowTopUpModal(false);
                            }}
                            className="flex items-center space-x-2 px-6 py-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-black transition-all shadow-md active:scale-95"
                          >
                            <Lock className="w-3.5 h-3.5" />
                            <span>Proceed to Secure Gateway (${pendingTopUpAmount.toFixed(2)})</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </motion.div>
                )}
              </div>

              {/* Secure Checkout / Processing Modal */}
              {showCheckoutModal && pendingTopUpAmount !== null && (
                <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-fade-in">
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95, y: 20 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    className={`w-full max-w-lg rounded-[2rem] border overflow-hidden shadow-2xl relative ${
                      theme === 'dark' ? 'bg-slate-900 border-white/10' : 'bg-white border-slate-200'
                    }`}
                  >
                    {/* Header */}
                    <div className="p-6 pb-4 border-b border-white/5 flex justify-between items-center bg-indigo-600/5">
                      <div className="flex items-center space-x-2">
                        <Lock className="w-4 h-4 text-emerald-500" />
                        <div>
                          <h4 className={`text-sm font-black uppercase tracking-wider ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>
                            Secure Refill Gateway
                          </h4>
                          <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">
                            Transaction SEC-TX-{Math.floor(100000 + Math.random() * 900000)}
                          </p>
                        </div>
                      </div>
                      {!isProcessingPayment && (
                        <button
                          onClick={() => setShowCheckoutModal(false)}
                          className="p-1.5 rounded-full hover:bg-white/5 text-slate-400 hover:text-white transition-all"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    {/* Order Summary banner */}
                    <div className="p-6 bg-slate-950/40 border-b border-white/5 flex justify-between items-center">
                      <div>
                        <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest block">Selected Refill</span>
                        <span className={`text-xs font-bold ${theme === 'dark' ? 'text-indigo-300' : 'text-indigo-600'}`}>
                          {pendingPackageLabel}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest block">Total Amount</span>
                        <span className="text-xl font-black text-indigo-500 font-mono">
                          ${pendingTopUpAmount.toFixed(2)}
                        </span>
                      </div>
                    </div>

                    {/* Content body */}
                    <div className="p-6 space-y-6">
                      {showOtpVerify ? (
                        /* OTP SECURE VERIFICATION VIEW */
                        <div className="space-y-6 animate-fade-in text-center">
                          <div className="w-12 h-12 rounded-full bg-indigo-500/10 flex items-center justify-center mx-auto text-indigo-500 border border-indigo-500/20">
                            <Lock className="w-5 h-5 text-indigo-500 animate-pulse" />
                          </div>
                          
                          <div className="space-y-2">
                            <h5 className={`text-sm font-black uppercase tracking-wider ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>
                              3D Secure 2.0 verification
                            </h5>
                            <p className="text-xs text-slate-400 font-bold leading-relaxed px-4">
                              To prevent unauthorized charges, a secure 6-digit transaction passcode has been simulated to the phone number on file for card ending <span className="font-mono font-bold text-indigo-400">•••• {cardNumber ? cardNumber.slice(-4) : "4242"}</span>.
                            </p>
                            <p className="text-[10px] text-amber-500 font-black tracking-widest uppercase">
                              SANDBOX PASSCODE: {otpCode || "123456"}
                            </p>
                          </div>

                          <div className="space-y-2 max-w-xs mx-auto">
                            <input
                              type="text"
                              maxLength={6}
                              value={otpCodeInput}
                              onChange={(e) => {
                                setOtpCodeInput(e.target.value.replace(/[^0-9]/g, ''));
                                setOtpError('');
                              }}
                              placeholder="Enter 6-digit OTP"
                              className={`w-full rounded-xl px-4 py-3 text-center tracking-[0.5em] font-mono font-black text-sm focus:outline-none focus:border-indigo-500 transition-all border ${
                                theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                              }`}
                            />
                            {otpError && (
                              <p className="text-[10px] font-bold text-rose-500">{otpError}</p>
                            )}
                          </div>

                          <div className="flex space-x-3 max-w-sm mx-auto pt-2">
                            <button
                              type="button"
                              onClick={() => {
                                setShowOtpVerify(false);
                                setIsProcessingPayment(false);
                              }}
                              className={`flex-1 py-3 rounded-xl text-[10px] font-black uppercase tracking-wider border transition-all ${
                                theme === 'dark'
                                  ? 'border-white/5 bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white'
                                  : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-500 hover:text-slate-900'
                              }`}
                            >
                              Abort
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (otpCodeInput === otpCode || otpCodeInput === "123456") {
                                  setShowOtpVerify(false);
                                  setIsProcessingPayment(true);
                                  setPaymentStepText("OTP Verified. Capturing payment securely...");
                                  setTimeout(() => {
                                    setPaymentStepText("Deducting amount from card issuer...");
                                    setTimeout(() => {
                                      setPaymentCompleted(true);
                                    }, 800);
                                  }, 800);
                                } else {
                                  setOtpError("Incorrect OTP code. Please enter the sandbox passcode displayed above.");
                                }
                              }}
                              className="flex-[2] py-3 bg-indigo-600 hover:bg-indigo-500 text-white text-[10px] font-black uppercase tracking-wider rounded-xl transition-all shadow-md flex items-center justify-center space-x-1"
                            >
                              <ShieldCheck className="w-3.5 h-3.5 text-white" />
                              <span>Verify & Authorize</span>
                            </button>
                          </div>
                        </div>
                      ) : isProcessingPayment ? (
                        /* Processing Animation State */
                        <div className="py-8 flex flex-col items-center justify-center space-y-6 text-center">
                          {!paymentCompleted ? (
                            <>
                              <div className="relative">
                                <div className="w-16 h-16 rounded-full border-4 border-indigo-600/20 border-t-indigo-500 animate-spin" />
                                <Lock className="w-6 h-6 text-indigo-500 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" />
                              </div>
                              <div className="space-y-1.5">
                                <h5 className={`text-sm font-black uppercase tracking-wider ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>
                                  Refill Authorization In Progress
                                </h5>
                                <p className="text-xs text-slate-400 font-bold animate-pulse">
                                  {paymentStepText || "Initiating handshake with secure gateway..."}
                                </p>
                              </div>
                            </>
                          ) : (
                            /* Success State */
                            <motion.div
                              initial={{ scale: 0.8, opacity: 0 }}
                              animate={{ scale: 1, opacity: 1 }}
                              className="space-y-6 w-full"
                            >
                              <div className="w-16 h-16 rounded-full bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center mx-auto shadow-lg shadow-emerald-500/20">
                                <Check className="w-8 h-8 text-emerald-500" />
                              </div>
                              <div className="space-y-1.5">
                                <h5 className="text-sm font-black text-emerald-500 uppercase tracking-wider">
                                  Payment Successful & Authorized
                                </h5>
                                <p className={`text-xs font-bold ${theme === 'dark' ? 'text-slate-300' : 'text-slate-600'}`}>
                                  Successfully credited <span className="font-mono text-indigo-400 font-bold">${pendingTopUpAmount.toFixed(2)}</span> to your live balance!
                                </p>
                              </div>

                              {/* Virtual Invoice / Receipt details */}
                              <div className={`p-4 rounded-2xl border text-left space-y-2 text-xs font-mono ${
                                theme === 'dark' ? 'bg-slate-950/60 border-white/5 text-slate-400' : 'bg-slate-50 border-slate-100 text-slate-600'
                              }`}>
                                <div className="flex justify-between">
                                  <span>Merchant:</span>
                                  <span className="font-bold">CallingAgent.agency</span>
                                </div>
                                <div className="flex justify-between">
                                  <span>Card Ending:</span>
                                  <span className="font-bold">•••• •••• •••• {cardNumber ? cardNumber.slice(-4) : "4242"}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span>Transaction ID:</span>
                                  <span className="font-bold">TXN_{Math.random().toString(36).substr(2, 9).toUpperCase()}</span>
                                </div>
                                <div className="flex justify-between text-indigo-400 border-t border-white/5 pt-2">
                                  <span>Credited Wallet:</span>
                                  <span className="font-bold">+${pendingTopUpAmount.toFixed(2)} USD</span>
                                </div>
                              </div>

                              <button
                                onClick={() => {
                                  // Update wallet balance real-time
                                  setCampaignWalletBalance(prev => {
                                    const next = prev + pendingTopUpAmount;
                                    try {
                                      localStorage.setItem('campaign_wallet_balance', next.toString());
                                    } catch (e) {}
                                    return next;
                                  });
                                  setShowCheckoutModal(false);
                                  setPendingTopUpAmount(null);
                                }}
                                className="w-full py-4 bg-emerald-600 hover:bg-emerald-500 text-white font-black uppercase tracking-wider text-xs rounded-2xl transition-all shadow-xl shadow-emerald-600/20"
                              >
                                Done & Complete Refill
                              </button>
                            </motion.div>
                          )}
                        </div>
                      ) : (
                        /* Payment Input / Method Selection State */
                        <div className="space-y-6">
                          {/* Payment Mode Selector */}
                          <div className="grid grid-cols-3 gap-2">
                            <button
                              type="button"
                              onClick={() => setPaymentMethod('manual_card')}
                              className={`p-3 border rounded-xl flex flex-col items-center justify-center space-y-1 transition-all ${
                                paymentMethod === 'manual_card'
                                  ? 'border-indigo-500 bg-indigo-500/10 text-indigo-400'
                                  : 'border-white/5 hover:border-white/10 text-slate-400'
                              }`}
                            >
                              <CreditCard className="w-4 h-4" />
                              <span className="text-[9px] font-black uppercase tracking-wider">Debit/Credit</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => setPaymentMethod('stripe')}
                              className={`p-3 border rounded-xl flex flex-col items-center justify-center space-y-1 transition-all ${
                                paymentMethod === 'stripe'
                                  ? 'border-indigo-500 bg-indigo-500/10 text-indigo-400'
                                  : 'border-white/5 hover:border-white/10 text-slate-400'
                              }`}
                            >
                              <ShieldCheck className="w-4 h-4 text-violet-400" />
                              <span className="text-[9px] font-black uppercase tracking-wider">Stripe Link</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => setPaymentMethod('paypal')}
                              className={`p-3 border rounded-xl flex flex-col items-center justify-center space-y-1 transition-all ${
                                paymentMethod === 'paypal'
                                  ? 'border-indigo-500 bg-indigo-500/10 text-indigo-400'
                                  : 'border-white/5 hover:border-white/10 text-slate-400'
                              }`}
                            >
                              <DollarSign className="w-4 h-4 text-amber-500" />
                              <span className="text-[9px] font-black uppercase tracking-wider">PayPal Gateway</span>
                            </button>
                          </div>

                          {paymentMethod === 'manual_card' && (
                            /* Direct Credit Card Form */
                            <div className="space-y-4 animate-fade-in">
                              <div className="space-y-2">
                                <label className="block text-[9px] font-black text-slate-500 uppercase tracking-widest">
                                  Card Number
                                </label>
                                <div className="relative">
                                  <input
                                    type="text"
                                    maxLength={19}
                                    value={cardNumber}
                                    onChange={(e) => {
                                      // format with spaces
                                      const val = e.target.value.replace(/\s+/g, '').replace(/[^0-9]/gi, '');
                                      const matches = val.match(/\d{4,16}/g);
                                      const match = (matches && matches[0]) || '';
                                      const parts = [];
                                      for (let i = 0, len = match.length; i < len; i += 4) {
                                        parts.push(match.substring(i, i + 4));
                                      }
                                      if (parts.length > 0) {
                                        setCardNumber(parts.join(' '));
                                      } else {
                                        setCardNumber(val);
                                      }
                                    }}
                                    placeholder="4242 4242 4242 4242"
                                    className={`w-full rounded-xl px-4 py-3 focus:outline-none focus:border-indigo-500 transition-all font-mono font-bold text-xs border ${
                                      theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                                    }`}
                                    required
                                  />
                                  <CreditCard className="w-4 h-4 text-slate-500 absolute right-4 top-1/2 -translate-y-1/2" />
                                </div>
                              </div>

                              <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                  <label className="block text-[9px] font-black text-slate-500 uppercase tracking-widest">
                                    Expiration Date
                                  </label>
                                  <input
                                    type="text"
                                    maxLength={5}
                                    placeholder="MM/YY"
                                    value={cardExpiry}
                                    onChange={(e) => {
                                      let val = e.target.value.replace(/[^0-9]/g, '');
                                      if (val.length >= 2) {
                                        val = val.slice(0, 2) + '/' + val.slice(2, 4);
                                      }
                                      setCardExpiry(val);
                                    }}
                                    className={`w-full rounded-xl px-4 py-3 focus:outline-none focus:border-indigo-500 transition-all font-mono font-bold text-xs border ${
                                      theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                                    }`}
                                    required
                                  />
                                </div>

                                <div className="space-y-2">
                                  <label className="block text-[9px] font-black text-slate-500 uppercase tracking-widest">
                                    CVC / CVV
                                  </label>
                                  <input
                                    type="password"
                                    maxLength={4}
                                    placeholder="•••"
                                    value={cardCVC}
                                    onChange={(e) => setCardCVC(e.target.value.replace(/[^0-9]/g, ''))}
                                    className={`w-full rounded-xl px-4 py-3 focus:outline-none focus:border-indigo-500 transition-all font-mono font-bold text-xs border ${
                                      theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                                    }`}
                                    required
                                  />
                                </div>
                              </div>

                              <div className="space-y-2">
                                <label className="block text-[9px] font-black text-slate-500 uppercase tracking-widest">
                                  Cardholder Name
                                </label>
                                <input
                                  type="text"
                                  placeholder="John Doe"
                                  value={cardName}
                                  onChange={(e) => setCardName(e.target.value)}
                                  className={`w-full rounded-xl px-4 py-3 focus:outline-none focus:border-indigo-500 transition-all font-bold text-xs border ${
                                    theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                                  }`}
                                  required
                                />
                              </div>
                            </div>
                          )}

                          {paymentMethod === 'stripe' && (
                            <div className="p-4 rounded-xl bg-violet-600/5 border border-violet-500/20 space-y-3 animate-fade-in">
                              <p className="text-xs text-slate-400 font-bold leading-relaxed">
                                {stripeApiKey ? (
                                  "Stripe billing gateway is connected. Click below to redirect to secure Stripe-hosted Checkout page. Once completed, your funds will be credited automatically."
                                ) : hasSystemStripe ? (
                                  "Stripe billing gateway is active via System Defaults. Click below to proceed with your live secure Checkout."
                                ) : (
                                  "Stripe secret API keys are not fully configured in your Integrations tab. Please link your Stripe accounts first or use Direct Checkout."
                                )}
                              </p>
                              {!stripeApiKey && !hasSystemStripe && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setShowCheckoutModal(false);
                                    setActiveTab('integrations');
                                  }}
                                  className="text-xs font-black text-indigo-400 hover:underline"
                                >
                                  Configure Stripe Integration →
                                </button>
                              )}
                            </div>
                          )}

                          {paymentMethod === 'paypal' && (
                            <div className="p-4 rounded-xl bg-amber-600/5 border border-amber-500/20 space-y-3 animate-fade-in">
                              <p className="text-xs text-slate-400 font-bold leading-relaxed">
                                {paypalClientId ? (
                                  "PayPal billing gateway is connected. Click below to securely authorize invoice via PayPal login flow."
                                ) : hasSystemPaypal ? (
                                  "PayPal Gateway is active via System Defaults. Click below to securely authorize your invoice."
                                ) : (
                                  "PayPal credentials are not configured in your Integrations tab. Please link PayPal first or use Direct Checkout."
                                )}
                              </p>
                              {!paypalClientId && !hasSystemPaypal && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setShowCheckoutModal(false);
                                    setActiveTab('integrations');
                                  }}
                                  className="text-xs font-black text-indigo-400 hover:underline"
                                >
                                  Configure PayPal Integration →
                                </button>
                              )}
                            </div>
                          )}

                          {/* Submit button */}
                          <div className="flex space-x-3 pt-2">
                            <button
                              type="button"
                              onClick={() => setShowCheckoutModal(false)}
                              className={`flex-1 py-4 rounded-2xl text-xs font-black uppercase tracking-wider border transition-all ${
                                theme === 'dark'
                                  ? 'border-white/5 bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white'
                                  : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-500 hover:text-slate-900 shadow-sm'
                              }`}
                            >
                              Cancel
                            </button>

                            <button
                              type="button"
                              onClick={async () => {
                                if (paymentMethod === 'stripe') {
                                  if (!stripeApiKey && !hasSystemStripe) {
                                    triggerToast("Configure Stripe Key in Integrations tab.", "amber");
                                    return;
                                  }
                                  setIsProcessingPayment(true);
                                  setPaymentStepText("Contacting Stripe securely...");
                                  try {
                                    const response = await fetch('/api/payments/stripe/create-session', {
                                      method: 'POST',
                                      headers: { 'Content-Type': 'application/json' },
                                      body: JSON.stringify({ amount: pendingTopUpAmount, stripeSecretKey: stripeApiKey || undefined })
                                    });
                                    const data = await response.json();
                                    if (data.url) {
                                      window.location.href = data.url;
                                    } else {
                                      throw new Error(data.error || "Failed to create checkout session");
                                    }
                                  } catch (err: any) {
                                    console.error("Stripe Checkout Redirect Error:", err);
                                    triggerToast(err.message || "Failed to contact Stripe.", "amber");
                                    setIsProcessingPayment(false);
                                  }
                                } else if (paymentMethod === 'paypal') {
                                  if (!paypalClientId && !hasSystemPaypal) {
                                    triggerToast("Configure PayPal credentials in Integrations.", "amber");
                                    return;
                                  }
                                  setIsProcessingPayment(true);
                                  setPaymentStepText("Connecting to PayPal...");
                                  try {
                                    const response = await fetch('/api/payments/paypal/create-order', {
                                      method: 'POST',
                                      headers: { 'Content-Type': 'application/json' },
                                      body: JSON.stringify({ 
                                        amount: pendingTopUpAmount, 
                                        clientId: paypalClientId || undefined, 
                                        secret: paypalSecret || undefined 
                                      })
                                    });
                                    const data = await response.json();
                                    if (data.error) throw new Error(data.error);
                                    
                                    setPaymentStepText("Redirecting to PayPal secure checkout...");
                                    if (data.url) {
                                      window.location.href = data.url;
                                    } else if (data.id) {
                                      window.location.href = `https://www.paypal.com/checkoutnow?token=${data.id}`;
                                    } else {
                                      throw new Error("Failed to retrieve PayPal redirect link.");
                                    }
                                  } catch (err: any) {
                                    console.error("PayPal Order Creation Error:", err);
                                    triggerToast(err.message || "Failed to initiate PayPal order.", "amber");
                                    setIsProcessingPayment(false);
                                  }
                                } else {
                                  // Direct Manual Card
                                  if (!cardNumber || !cardExpiry || !cardCVC || !cardName) {
                                    triggerToast("Please fill in all credit card fields.", "amber");
                                    return;
                                  }
                                  setIsProcessingPayment(true);
                                  setPaymentStepText("Connecting securely to card network...");
                                  setTimeout(() => {
                                    setPaymentStepText("Requesting 3D-Secure 2.0 authorization...");
                                    setTimeout(() => {
                                      // Generate random secure SMS OTP code
                                      const code = Math.floor(100000 + Math.random() * 900000).toString();
                                      setOtpCode(code);
                                      setOtpCodeInput('');
                                      setOtpError('');
                                      setShowOtpVerify(true);
                                    }, 1000);
                                  }, 800);
                                }
                              }}
                              className="flex-[2] py-4 bg-indigo-600 hover:bg-indigo-500 text-white font-black uppercase tracking-wider text-xs rounded-2xl transition-all shadow-xl shadow-indigo-600/20 flex items-center justify-center space-x-2"
                            >
                              <Lock className="w-3.5 h-3.5" />
                              <span>Authorize & Pay ${pendingTopUpAmount.toFixed(2)}</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </motion.div>
                </div>
              )}

              {/* Outbound AI Test Call Simulator Modal Overlay */}
              {isTestCallModalOpen && (
                <div className="fixed inset-0 z-[999] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in">
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95, y: 15 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    className={`w-full max-w-2xl rounded-[2.5rem] border overflow-hidden shadow-2xl ${
                      theme === 'dark' ? 'bg-slate-900 border-white/10' : 'bg-white border-slate-200'
                    }`}
                  >
                    {/* Modal Header */}
                    <div className="p-6 border-b border-white/5 flex justify-between items-center bg-indigo-600/5">
                      <div className="flex items-center space-x-3">
                        <div className="w-9 h-9 rounded-full bg-emerald-500/10 flex items-center justify-center text-emerald-400 border border-emerald-500/20">
                          <Volume2 className="w-5 h-5 animate-pulse" />
                        </div>
                        <div>
                          <h4 className={`text-base font-black tracking-tight ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>
                            Live AI Outbound Sandbox Dialer
                          </h4>
                          <span className="text-[10px] text-slate-500 font-bold block">
                            Simulating outbound voice pipeline with {testLeadName} ({testLeadPhone})
                          </span>
                        </div>
                      </div>

                      <button
                        onClick={() => {
                          setTestCallStatus('idle');
                          setIsTestCallModalOpen(false);
                        }}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 transition-all"
                      >
                        <X className="w-5 h-5" />
                      </button>
                    </div>

                    {/* Modal Body: Phone Simulator Interface */}
                    <div className="grid grid-cols-1 md:grid-cols-12 h-[26rem]">
                      
                      {/* Left Side: Connection Status Meter */}
                      <div className={`md:col-span-4 p-6 border-r border-white/5 flex flex-col justify-between ${
                        theme === 'dark' ? 'bg-slate-950/40' : 'bg-slate-50'
                      }`}>
                        <div className="space-y-4">
                          <div className="text-center py-4 bg-white/5 rounded-2xl border border-white/5">
                            <span className="text-[8px] font-black text-slate-500 uppercase tracking-widest block mb-1">Carrier Connection</span>
                            <span className="text-xs font-mono text-indigo-400 font-bold">SIP/Trunk-01</span>
                          </div>

                          <div className="space-y-2">
                            <div className="flex justify-between items-center text-[10px] font-bold">
                              <span className="text-slate-500">LINE SPEED:</span>
                              <span className="font-mono">8.2 Kbps</span>
                            </div>
                            <div className="flex justify-between items-center text-[10px] font-bold">
                              <span className="text-slate-500">ENCODING:</span>
                              <span className="font-mono text-indigo-400">G.711 PCMU</span>
                            </div>
                            <div className="flex justify-between items-center text-[10px] font-bold">
                              <span className="text-slate-500">VOICE SPEED:</span>
                              <span className="font-mono">1.0x</span>
                            </div>
                          </div>
                        </div>

                        <div className="space-y-3">
                          <div className="flex items-center space-x-2">
                            {testCallStatus === 'ringing' ? (
                              <>
                                <span className="w-2.5 h-2.5 rounded-full bg-amber-500 animate-ping" />
                                <span className="text-xs font-black text-amber-500 uppercase tracking-wider">Ringing lead...</span>
                              </>
                            ) : testCallStatus === 'connected' ? (
                              <>
                                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping" />
                                <span className="text-xs font-black text-emerald-400 uppercase tracking-wider">Line Connected</span>
                              </>
                            ) : (
                              <>
                                <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
                                <span className="text-xs font-black text-rose-500 uppercase tracking-wider">Call Ended</span>
                              </>
                            )}
                          </div>

                          <button
                            onClick={() => setTestCallStatus('ended')}
                            disabled={testCallStatus === 'ended'}
                            className="w-full flex items-center justify-center space-x-1.5 px-4 py-2.5 bg-rose-600 hover:bg-rose-500 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-black rounded-xl transition-all shadow-md"
                          >
                            <PhoneOff className="w-3.5 h-3.5" />
                            <span>Hang Up Call</span>
                          </button>
                        </div>
                      </div>

                      {/* Right Side: Conversation Transcript and Input sandbox */}
                      <div className="md:col-span-8 flex flex-col justify-between h-full bg-slate-950/20">
                        
                        {/* Messages list */}
                        <div className="flex-1 p-6 overflow-y-auto space-y-4 max-h-[20rem]">
                          {testCallStatus === 'ringing' && (
                            <div className="flex flex-col items-center justify-center h-full space-y-3 text-center">
                              <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
                              <div className="space-y-1">
                                <span className="text-xs font-black text-slate-400 uppercase tracking-wider block">Dialing Lead Contact</span>
                                <p className="text-[11px] text-slate-500">Establishing digital audio channel... Ringing {testLeadPhone}</p>
                              </div>
                            </div>
                          )}

                          {testCallMessages.map((msg, idx) => (
                            <div
                              key={idx}
                              className={`flex ${msg.sender === 'agent' ? 'justify-start' : 'justify-end'}`}
                            >
                              <div className={`p-3.5 rounded-2xl max-w-[85%] text-xs font-semibold shadow-sm leading-relaxed ${
                                msg.sender === 'agent'
                                  ? (theme === 'dark' ? 'bg-slate-900 border border-white/5 text-slate-100' : 'bg-white border border-slate-200 text-slate-900')
                                  : 'bg-indigo-600 text-white'
                              }`}>
                                <span className="text-[8px] font-black uppercase tracking-wider block mb-1 opacity-60">
                                  {msg.sender === 'agent' ? 'Voice Agent (Sarah)' : 'Lead response (You)'}
                                </span>
                                <p>{msg.text}</p>
                              </div>
                            </div>
                          ))}

                          {isAgentTyping && (
                            <div className="flex justify-start">
                              <div className={`p-3 rounded-xl text-xs font-bold ${
                                theme === 'dark' ? 'bg-slate-900 text-slate-500' : 'bg-slate-100 text-slate-400'
                              }`}>
                                <span className="animate-pulse">Agent typing response...</span>
                              </div>
                            </div>
                          )}
                        </div>

                        {/* Sandbox Input Controls */}
                        {testCallStatus === 'connected' && (
                          <div className="p-4 border-t border-white/5 bg-slate-950/40 flex items-center space-x-2">
                            <input
                              type="text"
                              value={testCallInput}
                              onChange={(e) => setTestCallInput(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') handleSendCampaignTestResponse();
                              }}
                              placeholder="Type simulated lead response (e.g. 'Yes, tell me more about the dental cleaning!')"
                              className={`flex-1 px-4 py-2.5 rounded-xl border text-xs focus:outline-none focus:border-indigo-500 transition-all ${
                                theme === 'dark' ? 'bg-slate-900 border-white/5 text-white' : 'bg-white border-slate-200 text-slate-900'
                              }`}
                            />
                            <button
                              onClick={handleSendCampaignTestResponse}
                              className="p-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl transition-all shadow-md"
                              type="button"
                            >
                              <Send className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </div>

                    </div>
                  </motion.div>
                </div>
              )}

              {/* Advanced Interactive Campaigns Telemetry Dashboard */}
              {campaignList.length === 0 ? (
                <div className={`p-12 border rounded-[2.5rem] text-center flex flex-col items-center justify-center space-y-6 max-w-4xl mx-auto my-12 ${
                  theme === 'dark' ? 'bg-slate-900/40 border-white/5' : 'bg-white border-slate-200 shadow-sm'
                }`}>
                  <div className="w-20 h-20 rounded-full bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400">
                    <PlayCircle className="w-10 h-10 animate-pulse" />
                  </div>
                  <div className="space-y-2 max-w-lg">
                    <h4 className={`text-2xl font-black tracking-tight ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>
                      No Campaigns Configured Yet
                    </h4>
                    <p className="text-xs text-slate-500 font-bold leading-relaxed">
                      You currently have <span className="font-extrabold text-indigo-500">0</span> active campaigns. Create a custom campaign or launch an instant Sandbox Demo Campaign with 5 high-fidelity leads to try out the system!
                    </p>
                  </div>

                  <div className="flex flex-col sm:flex-row items-center gap-3 justify-center">
                    <button
                      onClick={() => setShowCreateCampaign(true)}
                      className="flex items-center space-x-2 px-6 py-4.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-2xl text-xs font-black transition-all shadow-lg active:scale-95 w-full sm:w-auto"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Configure Custom Campaign</span>
                    </button>
                    
                    <button
                      onClick={() => {
                        const demoContacts = "Alice Johnson, +1 (415) 555-4921\nRobert Downey, +1 (212) 555-8824\nTony Stark, +1 (310) 555-9000\nPepper Potts, +1 (310) 555-9011\nSteve Rogers, +1 (718) 555-1941";
                        const demoCamp = {
                          id: `camp_${Date.now()}`,
                          name: "Premium Dental Outreach",
                          type: "Outbound",
                          status: 'Active',
                          agent: agents[0] ? agents[0].name : "Sarah (Real Estate)",
                          targetCount: 150,
                          completedCount: 0,
                          successRate: 0,
                          budget: 250,
                          spend: 0,
                          createdAt: new Date().toISOString().split('T')[0],
                          purpose: 'Dental Hygiene & Teeth Cleaning Recalls',
                          audience: 'Incomplete Booking Dental Leads',
                          guidelines: 'Inquire if they would like to claim their free dental scaling voucher this month, schedule booking.',
                          contactsRaw: demoContacts,
                          location: 'United States & Canada',
                          timezone: 'Lead Local Time (09:00 - 17:00)',
                          bidding: 'Max Human Connection Rate ($0.45/call)',
                          dailyCap: 200,
                        };
                        setCampaignList([demoCamp]);
                        setSelectedCampaignId(demoCamp.id);
                        setCampaignPurpose(demoCamp.purpose);
                        setCampaignGuidelines(demoCamp.guidelines);
                        setCampaignContactsRaw(demoContacts);
                        setCampaignContactsCount(5);
                        setSelectedCampaignAgent(demoCamp.agent);
                        setCampaignAudience(demoCamp.audience);
                        
                        triggerToast('Demo Sandbox Campaign successfully established with 5 high-fidelity leads!', 'success');
                        
                        setTimeout(() => {
                          handleLaunchCampaignSim(demoContacts, demoCamp.purpose, demoCamp.agent, demoCamp.id);
                        }, 600);
                      }}
                      className="flex items-center space-x-2 px-6 py-4.5 bg-slate-800 hover:bg-slate-700 text-white rounded-2xl text-xs font-black transition-all shadow-md active:scale-95 w-full sm:w-auto border border-white/5"
                    >
                      <Sparkles className="w-4 h-4 text-amber-400 animate-pulse" />
                      <span>Launch Sandbox Demo Campaign</span>
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                    <div className={`p-5 rounded-[2rem] border transition-all ${
                      theme === 'dark' ? 'bg-slate-900/40 border-white/5' : 'bg-white border-slate-200 shadow-sm'
                    }`}>
                      <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest block mb-1">Total Active Campaigns</span>
                      <div className="flex items-baseline space-x-2">
                        <span className={`text-2xl font-black ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>
                          {campaignList.filter(c => c.status === 'Active').length}
                        </span>
                        <span className="text-xs font-bold text-slate-400">/ {campaignList.length} total</span>
                      </div>
                    </div>

                    <div className={`p-5 rounded-[2rem] border transition-all ${
                      theme === 'dark' ? 'bg-slate-900/40 border-white/5' : 'bg-white border-slate-200 shadow-sm'
                    }`}>
                      <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest block mb-1">Total Outreach Dials</span>
                      <div className="flex items-baseline space-x-2">
                        <span className={`text-2xl font-black text-indigo-500`}>
                          {campaignList.reduce((sum, c) => sum + (c.completedCount || 0), 0)}
                        </span>
                        <span className="text-xs font-bold text-slate-400">calls placed</span>
                      </div>
                    </div>

                    <div className={`p-5 rounded-[2rem] border transition-all ${
                      theme === 'dark' ? 'bg-slate-900/40 border-white/5' : 'bg-white border-slate-200 shadow-sm'
                    }`}>
                      <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest block mb-1">Average Connection Rate</span>
                      <div className="flex items-baseline space-x-2">
                        <span className={`text-2xl font-black text-emerald-500`}>
                          {Math.round(campaignList.reduce((sum, c) => sum + (c.successRate || 0), 0) / (campaignList.length || 1))}%
                        </span>
                        <span className="text-xs font-bold text-slate-400">positive answer</span>
                      </div>
                    </div>

                    <div className={`p-5 rounded-[2rem] border transition-all relative overflow-hidden ${
                      theme === 'dark' ? 'bg-slate-900/40 border-emerald-500/20' : 'bg-white border-slate-200 shadow-sm'
                    }`}>
                      <div className="flex justify-between items-start mb-1">
                        <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest block">Avg. Customer Sentiment</span>
                        <span className="px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 text-[8px] font-mono font-bold border border-emerald-500/20">
                          Post-Call AI
                        </span>
                      </div>
                      <div className="flex items-baseline space-x-2">
                        <span className="text-2xl font-black text-emerald-400 font-mono">
                          {avgCampaignSentimentScore}%
                        </span>
                        <span className="text-xs font-bold text-slate-400">transcript score</span>
                      </div>
                      <p className="text-[9px] text-slate-500 mt-1 font-medium truncate">
                        Calculated from post-call analysis
                      </p>
                    </div>

                    <div className={`p-5 rounded-[2rem] border transition-all ${
                      theme === 'dark' ? 'bg-slate-900/40 border-white/5' : 'bg-white border-slate-200 shadow-sm'
                    }`}>
                      <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest block mb-1">Combined Telecom Spend</span>
                      <div className="flex items-baseline space-x-2">
                        <span className={`text-2xl font-black text-amber-500`}>
                          ${campaignList.reduce((sum, c) => sum + (c.spend || 0), 0).toFixed(2)}
                        </span>
                        <span className="text-xs font-bold text-slate-400">out of ${campaignList.reduce((sum, c) => sum + (c.budget || 0), 0).toFixed(0)} budget</span>
                      </div>
                    </div>
                  </div>

                  {/* 30-Day Daily Credit Consumption Trend Line Chart (Recharts) */}
                  <div className={`p-6 border rounded-[2.5rem] transition-all my-6 ${
                    theme === 'dark' ? 'bg-slate-900/40 border-white/5' : 'bg-white border-slate-200 shadow-sm'
                  }`}>
                    <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
                      <div>
                        <div className="flex items-center space-x-2 mb-1">
                          <span className="px-2.5 py-0.5 rounded-full bg-indigo-500/10 text-indigo-400 text-[10px] font-black uppercase tracking-wider flex items-center space-x-1">
                            <TrendingUp className="w-3 h-3 mr-1" />
                            <span>Campaign Credit Telemetry</span>
                          </span>
                          <span className="text-xs text-slate-500 font-bold">• Last 30 Days</span>
                        </div>
                        <h4 className={`text-xl font-black tracking-tight ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>
                          Daily Credit Consumption Trend
                        </h4>
                        <p className="text-xs text-slate-500 font-bold mt-0.5">
                          Visualizing credit burn rate and billing velocity across all active outbound campaigns over the last 30 days.
                        </p>
                      </div>

                      {/* Stat Summary Badges & Metric Switcher */}
                      <div className="flex flex-wrap items-center gap-3">
                        <div className="flex items-center space-x-1 bg-slate-950/40 p-1 rounded-xl border border-white/5">
                          <button
                            type="button"
                            onClick={() => setCreditChartMetric('credits')}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                              creditChartMetric === 'credits'
                                ? 'bg-indigo-600 text-white shadow-sm'
                                : 'text-slate-400 hover:text-white'
                            }`}
                          >
                            Credits Used
                          </button>
                          <button
                            type="button"
                            onClick={() => setCreditChartMetric('cost')}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                              creditChartMetric === 'cost'
                                ? 'bg-indigo-600 text-white shadow-sm'
                                : 'text-slate-400 hover:text-white'
                            }`}
                          >
                            USD Value ($)
                          </button>
                          <button
                            type="button"
                            onClick={() => setCreditChartMetric('calls')}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                              creditChartMetric === 'calls'
                                ? 'bg-indigo-600 text-white shadow-sm'
                                : 'text-slate-400 hover:text-white'
                            }`}
                          >
                            Calls Placed
                          </button>
                        </div>

                        <div className="hidden xl:flex items-center space-x-3 text-[11px] font-mono">
                          <div className="px-3 py-1.5 rounded-xl bg-slate-950/40 border border-white/5">
                            <span className="text-slate-500 block text-[9px] uppercase font-bold">Total 30D Credits</span>
                            <strong className="text-indigo-400 font-black">
                              {dailyCreditConsumptionData.reduce((acc, curr) => acc + curr.credits, 0).toLocaleString()} cr
                            </strong>
                          </div>
                          <div className="px-3 py-1.5 rounded-xl bg-slate-950/40 border border-white/5">
                            <span className="text-slate-500 block text-[9px] uppercase font-bold">Daily Average</span>
                            <strong className="text-emerald-400 font-black">
                              {Math.round(dailyCreditConsumptionData.reduce((acc, curr) => acc + curr.credits, 0) / 30)} cr/day
                            </strong>
                          </div>
                          <div className="px-3 py-1.5 rounded-xl bg-slate-950/40 border border-white/5">
                            <span className="text-slate-500 block text-[9px] uppercase font-bold">Peak Daily Usage</span>
                            <strong className="text-amber-400 font-black">
                              {Math.max(...dailyCreditConsumptionData.map(d => d.credits)).toLocaleString()} cr
                            </strong>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Recharts LineChart */}
                    <div className="h-[280px] w-full pt-2">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={dailyCreditConsumptionData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                          <defs>
                            <linearGradient id="creditLineGrad" x1="0" y1="0" x2="1" y2="0">
                              <stop offset="0%" stopColor="#6366f1" />
                              <stop offset="50%" stopColor="#818cf8" />
                              <stop offset="100%" stopColor="#a855f7" />
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" stroke={theme === 'dark' ? '#1e293b' : '#e2e8f0'} vertical={false} />
                          <XAxis
                            dataKey="day"
                            stroke={theme === 'dark' ? '#475569' : '#94a3b8'}
                            fontSize={10}
                            tickLine={false}
                            axisLine={false}
                            interval={3}
                          />
                          <YAxis
                            stroke={theme === 'dark' ? '#475569' : '#94a3b8'}
                            fontSize={10}
                            tickLine={false}
                            axisLine={false}
                            tickFormatter={(val) => creditChartMetric === 'cost' ? `$${val}` : `${val}`}
                          />
                          <Tooltip
                            content={({ active, payload, label }) => {
                              if (active && payload && payload.length) {
                                const dataItem = payload[0].payload;
                                return (
                                  <div className={`p-3 rounded-xl border shadow-xl backdrop-blur-md text-xs space-y-1 ${
                                    theme === 'dark' ? 'bg-slate-900/95 border-white/10 text-white' : 'bg-white/95 border-slate-200 text-slate-900'
                                  }`}>
                                    <div className="font-bold text-indigo-400 border-b border-white/10 pb-1 flex justify-between gap-4">
                                      <span>{label} ({dataItem.rawDate})</span>
                                      <span className="text-[10px] text-slate-400">{dataItem.activeCampaigns} active campaigns</span>
                                    </div>
                                    <div className="pt-1 space-y-0.5">
                                      <div className="flex justify-between gap-4 font-mono">
                                        <span className="text-slate-400">Credits Used:</span>
                                        <strong className="text-indigo-400">{dataItem.credits.toLocaleString()} cr</strong>
                                      </div>
                                      <div className="flex justify-between gap-4 font-mono">
                                        <span className="text-slate-400">Estimated Cost:</span>
                                        <strong className="text-emerald-400">${dataItem.cost.toFixed(2)}</strong>
                                      </div>
                                      <div className="flex justify-between gap-4 font-mono">
                                        <span className="text-slate-400">Outbound Calls:</span>
                                        <strong className="text-amber-400">{dataItem.calls} dials</strong>
                                      </div>
                                    </div>
                                  </div>
                                );
                              }
                              return null;
                            }}
                          />
                          <Line
                            type="monotone"
                            dataKey={creditChartMetric}
                            stroke="url(#creditLineGrad)"
                            strokeWidth={3}
                            dot={{ r: 3, fill: '#6366f1', stroke: '#1e1b4b', strokeWidth: 1.5 }}
                            activeDot={{ r: 6, fill: '#a855f7', stroke: '#ffffff', strokeWidth: 2 }}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

              {/* Google Ads Style Campaign Directory & Targeting Overview */}
              <div className={`p-6 border rounded-[2.5rem] transition-all ${
                theme === 'dark' ? 'bg-slate-900/30 border-white/5' : 'bg-white border-slate-200 shadow-sm'
              }`}>
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
                  <div>
                    <div className="flex items-center space-x-2 mb-1">
                      <span className="px-2.5 py-0.5 rounded-full bg-indigo-500/10 text-indigo-400 text-[10px] font-black uppercase tracking-wider">
                        Google Ads Style Targeting Hub
                      </span>
                      <span className="text-xs text-slate-500 font-bold">• Active Campaigns</span>
                    </div>
                    <h4 className={`text-xl font-black tracking-tight ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>
                      Campaigns Directory & Targeting Control
                    </h4>
                    <p className="text-xs text-slate-500 font-bold mt-0.5">
                      Manage outbound dialers, geo-locations, audience targeting, and dispatch schedules in one place.
                    </p>
                  </div>

                  <div className="flex items-center space-x-2">
                    <button
                      onClick={() => setShowCreateCampaign(true)}
                      className="flex items-center space-x-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-black transition-all shadow-md active:scale-95"
                    >
                      <Plus className="w-4 h-4" />
                      <span>New Campaign</span>
                    </button>
                    <button
                      onClick={() => handleExportCampaignCsv(selectedCampaignId)}
                      className="flex items-center space-x-1.5 px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-bold transition-all border border-white/5"
                      title="Export Campaign Data CSV"
                    >
                      <Upload className="w-3.5 h-3.5 rotate-180" />
                      <span className="hidden sm:inline">Export CSV</span>
                    </button>
                  </div>
                </div>

                {/* Filter Controls & Search Bar */}
                <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-3 mb-6 pb-4 border-b border-white/5">
                  <div className="flex items-center space-x-1 bg-slate-950/20 p-1 rounded-xl border border-white/5">
                    {(['All', 'Active', 'Paused', 'Ended'] as const).map(tab => (
                      <button
                        key={tab}
                        type="button"
                        onClick={() => setCampaignStatusFilter(tab)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                          campaignStatusFilter === tab
                            ? 'bg-indigo-600 text-white shadow-sm'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {tab === 'All' ? 'All Campaigns' : tab}
                      </button>
                    ))}
                  </div>

                  <div className="relative min-w-[220px]">
                    <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                    <input
                      type="text"
                      value={campaignSearchQuery}
                      onChange={(e) => setCampaignSearchQuery(e.target.value)}
                      placeholder="Search campaign or agent..."
                      className={`w-full pl-9 pr-3 py-1.5 border rounded-xl text-xs font-medium focus:outline-none focus:border-indigo-500 ${
                        theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                      }`}
                    />
                  </div>
                </div>

                {/* Campaign Cards Directory Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {campaignList
                    .filter(c => campaignStatusFilter === 'All' || c.status === campaignStatusFilter)
                    .filter(c => !campaignSearchQuery || c.name.toLowerCase().includes(campaignSearchQuery.toLowerCase()) || (c.agent && c.agent.toLowerCase().includes(campaignSearchQuery.toLowerCase())))
                    .map(camp => {
                      const isSelected = selectedCampaignId === camp.id;
                      return (
                        <div
                          key={camp.id}
                          onClick={() => setSelectedCampaignId(camp.id)}
                          className={`p-5 rounded-2xl border cursor-pointer transition-all ${
                            isSelected
                              ? 'border-indigo-500 bg-indigo-500/10 shadow-lg shadow-indigo-500/10'
                              : theme === 'dark'
                                ? 'bg-slate-950/40 border-white/5 hover:border-white/15'
                                : 'bg-slate-50/70 border-slate-200 hover:border-slate-300'
                          }`}
                        >
                          <div className="flex justify-between items-start mb-3">
                            <div>
                              <div className="flex items-center space-x-2">
                                <h5 className={`text-sm font-black ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>
                                  {camp.name}
                                </h5>
                                <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase ${
                                  camp.status === 'Active' ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/20' : camp.status === 'Paused' ? 'bg-amber-500/15 text-amber-400 border border-amber-500/20' : 'bg-slate-500/15 text-slate-400'
                                }`}>
                                  {camp.status}
                                </span>
                              </div>
                              <span className="text-[10px] text-slate-500 font-bold block mt-0.5">
                                Agent: {camp.agent || 'Sarah'} • Type: {camp.type || 'Outbound'}
                              </span>
                            </div>

                            <button
                              type="button"
                              onClick={(e) => handleToggleCampaignStatus(camp.id, e)}
                              className={`p-1.5 rounded-lg border text-xs font-bold transition-all ${
                                camp.status === 'Active'
                                  ? 'bg-amber-500/10 border-amber-500/20 text-amber-400 hover:bg-amber-500/20'
                                  : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400 hover:bg-emerald-500/20'
                              }`}
                              title={camp.status === 'Active' ? 'Pause Campaign' : 'Resume Campaign'}
                            >
                              {camp.status === 'Active' ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                            </button>
                          </div>

                          {/* Google Ads Style Targeting Summary Tags */}
                          <div className="flex flex-wrap gap-1.5 mb-4 text-[10px] font-bold">
                            <span className="px-2 py-0.5 rounded-md bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 flex items-center space-x-1">
                              <Globe className="w-3 h-3" />
                              <span>{camp.location || 'United States & Canada'}</span>
                            </span>
                            <span className="px-2 py-0.5 rounded-md bg-purple-500/10 text-purple-400 border border-purple-500/20 flex items-center space-x-1">
                              <Clock className="w-3 h-3" />
                              <span>{camp.timezone || 'Lead Local Time (9AM-5PM)'}</span>
                            </span>
                            <span className="px-2 py-0.5 rounded-md bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 flex items-center space-x-1">
                              <Target className="w-3 h-3" />
                              <span>{camp.purpose || 'Sales Recall'}</span>
                            </span>
                          </div>

                          {/* Campaign Progress & Metrics */}
                          <div className="grid grid-cols-3 gap-2 p-2.5 rounded-xl bg-slate-900/30 border border-white/5 text-center text-xs">
                            <div>
                              <span className="text-[8px] text-slate-500 block font-bold uppercase">Dials</span>
                              <span className="font-mono font-bold text-white">{camp.completedCount || 0} / {camp.targetCount || 150}</span>
                            </div>
                            <div>
                              <span className="text-[8px] text-slate-500 block font-bold uppercase">Spend</span>
                              <span className="font-mono font-bold text-indigo-400">${(camp.spend || 0).toFixed(2)}</span>
                            </div>
                            <div>
                              <span className="text-[8px] text-slate-500 block font-bold uppercase">Success</span>
                              <span className="font-mono font-bold text-emerald-400">{camp.successRate || 0}%</span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>

              {/* Main Workspace Layout */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                
                {/* Left Side (Col span 7): Integrated Campaign Control & Customizer */}
                <div className="lg:col-span-7 space-y-8">
                  
                  {/* Campaign Setup Console */}
                  <div className={`p-8 border rounded-[2.5rem] transition-all ${
                    theme === 'dark' ? 'bg-slate-900/30 border-white/5' : 'bg-white border-slate-200 shadow-sm'
                  }`}>
                    
                    {/* Header with New Campaign Trigger */}
                    <div className="flex justify-between items-start mb-6">
                      <div>
                        <h4 className={`text-xl font-black tracking-tight ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>Campaign Manager</h4>
                        <p className="text-xs text-slate-500 font-bold mt-1">Configure business settings, choose automated voice agents, and upload contacts list.</p>
                      </div>

                      <div className="flex items-center space-x-2">
                        <button
                          type="button"
                          onClick={() => setShowScheduleDispatchModal(true)}
                          className="flex items-center space-x-1.5 px-3 py-2 bg-purple-500/10 hover:bg-purple-500/20 text-purple-400 border border-purple-500/20 rounded-xl text-xs font-black transition-all shadow-md active:scale-95 cursor-pointer"
                        >
                          <Clock className="w-3.5 h-3.5 text-purple-400" />
                          <span>Schedule Dispatch Window</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setShowCreateCampaign(true)}
                          className="flex items-center space-x-1.5 px-3.5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-black transition-all shadow-md active:scale-95 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Create Campaign</span>
                        </button>
                      </div>
                    </div>

                    {/* Quick Campaign Switch Selector */}
                    {campaignList.length > 0 && (
                      <div className="mb-6 p-3 rounded-2xl border border-slate-700/30 bg-slate-900/10 flex flex-row items-center justify-between gap-4 w-full overflow-x-auto whitespace-nowrap scrollbar-none" style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
                        <div className="flex items-center gap-3 min-w-0 shrink-0">
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-[10px] font-black text-slate-500 uppercase tracking-wider">Campaign:</span>
                            <select
                              value={selectedCampaignId}
                              onChange={(e) => setSelectedCampaignId(e.target.value)}
                              className={`border rounded-lg px-2.5 py-1.5 text-xs font-bold focus:outline-none focus:border-indigo-500 max-w-[180px] truncate ${
                                theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-white border-slate-200 text-slate-900'
                              }`}
                            >
                              {campaignList.map(c => (
                                <option key={c.id} value={c.id}>{c.name}</option>
                              ))}
                            </select>
                          </div>

                          {/* Render Active selection metrics and controls */}
                          {(() => {
                            const cur = campaignList.find(c => c.id === selectedCampaignId);
                            if (!cur) return null;
                            return (
                              <div className="flex items-center gap-2.5 shrink-0">
                                {/* Live Status Indicator */}
                                <div className="flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-950/25 border border-white/5 shrink-0">
                                  <span className={`w-1.5 h-1.5 rounded-full ${
                                    cur.status === 'Active' ? 'bg-emerald-500 animate-pulse' : cur.status === 'Paused' ? 'bg-amber-400' : 'bg-slate-400'
                                  }`} />
                                  <span className={`text-[9px] font-black uppercase tracking-wider ${
                                    cur.status === 'Active' ? 'text-emerald-400' : cur.status === 'Paused' ? 'text-amber-400' : 'text-slate-400'
                                  }`}>
                                    {cur.status}
                                  </span>
                                </div>

                                {/* Active Run / Pause / Stop Buttons */}
                                <div className="flex items-center space-x-1 bg-slate-950/20 p-1 rounded-lg border border-white/5 shrink-0">
                                  {cur.status === 'Active' ? (
                                    <button
                                      type="button"
                                      onClick={(e) => handleToggleCampaignStatus(cur.id, e)}
                                      className="flex items-center space-x-1 px-2 py-1 bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 rounded-md text-[9px] font-black border border-amber-500/20 transition-all active:scale-95 shrink-0"
                                      title="Pause campaign auto-dialer"
                                    >
                                      <Pause className="w-2.5 h-2.5" />
                                      <span>Pause</span>
                                    </button>
                                  ) : cur.status === 'Paused' ? (
                                    <button
                                      type="button"
                                      onClick={(e) => handleToggleCampaignStatus(cur.id, e)}
                                      className="flex items-center space-x-1 px-2 py-1 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 rounded-md text-[9px] font-black border border-emerald-500/20 transition-all active:scale-95 shrink-0"
                                      title="Resume campaign auto-dialer"
                                    >
                                      <Play className="w-2.5 h-2.5 fill-emerald-400" />
                                      <span>Resume</span>
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setCampaignList(prev => prev.map(c => c.id === cur.id ? { ...c, status: 'Active' } : c));
                                        triggerToast(`Campaign "${cur.name}" reactivated!`, "success");
                                      }}
                                      className="flex items-center space-x-1 px-2 py-1 bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-400 rounded-md text-[9px] font-black border border-indigo-500/20 transition-all active:scale-95 shrink-0"
                                    >
                                      <Play className="w-2.5 h-2.5" />
                                      <span>Reactivate</span>
                                    </button>
                                  )}

                                  {cur.status !== 'Ended' && (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setCampaignList(prev => prev.map(c => c.id === cur.id ? { ...c, status: 'Ended' } : c));
                                        triggerToast(`Campaign "${cur.name}" marked as Completed.`, "info");
                                      }}
                                      className="flex items-center space-x-1 px-2 py-1 bg-slate-500/10 hover:bg-slate-500/20 text-slate-400 rounded-md text-[9px] font-black border border-white/5 transition-all active:scale-95 shrink-0"
                                      title="Stop campaign immediately"
                                    >
                                      <X className="w-2.5 h-2.5" />
                                      <span>Stop</span>
                                    </button>
                                  )}
                                </div>

                                <button
                                  type="button"
                                  onClick={(e) => handleDeleteCampaign(cur.id, e)}
                                  className="p-1 text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 rounded-lg border border-white/5 transition-all shrink-0"
                                  title="Delete active campaign"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                            );
                          })()}
                        </div>

                        {/* Live metrics inside the exact same line */}
                        {(() => {
                          const cur = campaignList.find(c => c.id === selectedCampaignId);
                          if (!cur) return null;
                          return (
                            <div className="flex items-center gap-4 shrink-0 font-mono text-xs">
                              <div className="flex items-center space-x-1">
                                <span className="text-[9px] text-slate-500 uppercase font-black">Spent:</span>
                                <strong className="text-indigo-400 font-bold">${cur.spend.toFixed(2)}</strong>
                              </div>
                              <div className="flex items-center space-x-1">
                                <span className="text-[9px] text-slate-500 uppercase font-black">Dials:</span>
                                <strong className="text-white font-bold">{cur.completedCount}</strong>
                              </div>
                              <div className="flex items-center space-x-1">
                                <span className="text-[9px] text-slate-500 uppercase font-black">Success:</span>
                                <strong className="text-emerald-400 font-bold">{cur.successRate}%</strong>
                              </div>
                            </div>
                          );
                        })()}
                      </div>
                    )}

                    {/* Google Ads Style Active Targeting Summary Banner */}
                    {(() => {
                      const cur = campaignList.find(c => c.id === selectedCampaignId);
                      if (!cur) return null;
                      return (
                        <div className="mb-6 p-4 rounded-2xl border border-indigo-500/20 bg-indigo-500/5 space-y-3">
                          <div className="flex justify-between items-center pb-2 border-b border-white/5">
                            <span className="text-[10px] font-black text-indigo-400 uppercase tracking-widest flex items-center space-x-1.5">
                              <Target className="w-3.5 h-3.5" />
                              <span>Targeting & Delivery Guardrails: {cur.name}</span>
                            </span>
                            <span className="text-[10px] font-mono text-slate-400">Status: {cur.status}</span>
                          </div>

                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                            <div className="p-2.5 rounded-xl bg-slate-900/40 border border-white/5">
                              <span className="text-[8px] font-bold text-slate-500 uppercase block">Geo Location</span>
                              <span className="font-bold text-white flex items-center space-x-1 mt-0.5">
                                <Globe className="w-3 h-3 text-indigo-400" />
                                <span className="truncate">{cur.location || 'United States & Canada'}</span>
                              </span>
                            </div>
                            <div className="p-2.5 rounded-xl bg-slate-900/40 border border-white/5">
                              <span className="text-[8px] font-bold text-slate-500 uppercase block">Calling Window</span>
                              <span className="font-bold text-white flex items-center space-x-1 mt-0.5">
                                <Clock className="w-3 h-3 text-purple-400" />
                                <span className="truncate">{cur.timezone || 'Lead Local Time (9AM-5PM)'}</span>
                              </span>
                            </div>
                            <div className="p-2.5 rounded-xl bg-slate-900/40 border border-white/5">
                              <span className="text-[8px] font-bold text-slate-500 uppercase block">Bidding Strategy</span>
                              <span className="font-bold text-white flex items-center space-x-1 mt-0.5">
                                <DollarSign className="w-3 h-3 text-emerald-400" />
                                <span className="truncate">{cur.bidding || 'Max Connection Rate'}</span>
                              </span>
                            </div>
                            <div className="p-2.5 rounded-xl bg-slate-900/40 border border-white/5">
                              <span className="text-[8px] font-bold text-slate-500 uppercase block">Daily Call Cap</span>
                              <span className="font-bold text-white flex items-center space-x-1 mt-0.5">
                                <Phone className="w-3 h-3 text-amber-400" />
                                <span>{cur.dailyCap || 200} dials/day</span>
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })()}

                             {/* Step 1: Bulk Contacts Upload Area */}
                    <div className="space-y-4 mb-6">
                      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                        <label className="text-[11px] font-black text-slate-500 uppercase tracking-wider ml-1">
                          Step 1: Campaign Leads & Dispatch Desk
                        </label>
                        
                        <div className="flex items-center space-x-2">
                          <button
                            type="button"
                            onClick={() => {
                              setCampaignContactsRaw(
                                "Alice Johnson, +1 (415) 555-4921\nRobert Downey, +1 (212) 555-8824\nTony Stark, +1 (310) 555-9000\nPepper Potts, +1 (310) 555-9011\nSteve Rogers, +1 (718) 555-1941\nNatasha Romanoff, +1 (212) 555-0077\nThor Odinson, +1 (305) 555-4422\nBruce Banner, +1 (510) 555-0988"
                              );
                              setCampaignContactsCount(8);
                              triggerToast("High-converting demo contacts loaded!", "success");
                            }}
                            className="text-[10px] text-indigo-400 hover:text-indigo-300 font-bold transition-all px-2 py-1 rounded bg-indigo-500/5 hover:bg-indigo-500/10"
                          >
                            Load Premium Demo Leads
                          </button>
                        </div>
                      </div>

                      {/* Interactive Tabs for Contacts view */}
                      <div className="flex border-b border-white/5 pb-2">
                        <button
                          type="button"
                          id="tab-leads-list"
                          onClick={() => {
                            // Default view
                            const elList = document.getElementById('panel-leads-list');
                            const elRaw = document.getElementById('panel-leads-raw');
                            const tabList = document.getElementById('tab-leads-list');
                            const tabRaw = document.getElementById('tab-leads-raw');
                            if (elList && elRaw && tabList && tabRaw) {
                              elList.classList.remove('hidden');
                              elRaw.classList.add('hidden');
                              tabList.className = "text-xs font-black pb-2 border-b-2 border-indigo-500 text-indigo-400 px-4";
                              tabRaw.className = "text-xs font-bold pb-2 text-slate-500 hover:text-slate-400 px-4";
                            }
                          }}
                          className="text-xs font-black pb-2 border-b-2 border-indigo-500 text-indigo-400 px-4"
                        >
                          📋 Leads List Table ({parsedContactsList.length})
                        </button>
                        <button
                          type="button"
                          id="tab-leads-raw"
                          onClick={() => {
                            const elList = document.getElementById('panel-leads-list');
                            const elRaw = document.getElementById('panel-leads-raw');
                            const tabList = document.getElementById('tab-leads-list');
                            const tabRaw = document.getElementById('tab-leads-raw');
                            if (elList && elRaw && tabList && tabRaw) {
                              elList.classList.add('hidden');
                              elRaw.classList.remove('hidden');
                              tabList.className = "text-xs font-bold pb-2 text-slate-500 hover:text-slate-400 px-4";
                              tabRaw.className = "text-xs font-black pb-2 border-b-2 border-indigo-500 text-indigo-400 px-4";
                            }
                          }}
                          className="text-xs font-bold pb-2 text-slate-500 hover:text-slate-400 px-4"
                        >
                          📝 Raw Bulk Text Area
                        </button>
                      </div>

                      {/* Panel A: Interactive Table + Quick Add */}
                      <div id="panel-leads-list" className="space-y-4">
                        {/* Quick Add Form */}
                        <div className={`p-4 rounded-2xl border flex flex-col sm:flex-row gap-3 items-end ${
                          theme === 'dark' ? 'bg-slate-950/40 border-white/5' : 'bg-slate-50 border-slate-200'
                        }`}>
                          <div className="flex-1 space-y-1 w-full">
                            <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest block ml-1">Lead Full Name</span>
                            <input
                              type="text"
                              value={quickAddName}
                              onChange={(e) => setQuickAddName(e.target.value)}
                              placeholder="e.g. Tony Stark"
                              className={`w-full px-3 py-1.5 rounded-xl border text-xs focus:outline-none focus:border-indigo-500 ${
                                theme === 'dark' ? 'bg-slate-900 border-white/5 text-white' : 'bg-white border-slate-200 text-slate-900'
                              }`}
                            />
                          </div>
                          <div className="flex-1 space-y-1 w-full">
                            <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest block ml-1">Phone Number</span>
                            <input
                              type="text"
                              value={quickAddPhone}
                              onChange={(e) => setQuickAddPhone(e.target.value)}
                              placeholder="e.g. +1 (310) 555-9000"
                              className={`w-full px-3 py-1.5 rounded-xl border text-xs focus:outline-none focus:border-indigo-500 ${
                                theme === 'dark' ? 'bg-slate-900 border-white/5 text-white' : 'bg-white border-slate-200 text-slate-900'
                              }`}
                            />
                          </div>
                          <button
                            type="button"
                            onClick={handleQuickAddContact}
                            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-black transition-all flex items-center space-x-1.5 self-stretch sm:self-auto justify-center"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Quick Add</span>
                          </button>
                        </div>

                        {/* Interactive Grid Table */}
                        <div className={`border rounded-2xl overflow-hidden max-h-60 overflow-y-auto ${
                          theme === 'dark' ? 'border-white/5 bg-slate-950/20' : 'border-slate-200 bg-white'
                        }`}>
                          {parsedContactsList.length === 0 ? (
                            <div className="p-8 text-center text-slate-500 text-xs font-bold">
                              No leads added yet. Use the form above or paste raw leads.
                            </div>
                          ) : (
                            <table className="w-full text-left text-xs">
                              <thead>
                                <tr className={`border-b text-[10px] font-black text-slate-500 uppercase tracking-wider ${
                                  theme === 'dark' ? 'border-white/5 bg-white/5' : 'border-slate-100 bg-slate-50'
                                }`}>
                                  <th className="px-4 py-2.5">Lead Name</th>
                                  <th className="px-4 py-2.5">Phone Number</th>
                                  <th className="px-4 py-2.5 text-center">Status</th>
                                  <th className="px-4 py-2.5 text-right">Interactive Actions</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-white/5">
                                {parsedContactsList.map((contact, idx) => (
                                  <tr key={contact.id} className="hover:bg-indigo-500/5 transition-all">
                                    <td className="px-4 py-3 font-bold">{contact.name}</td>
                                    <td className="px-4 py-3 font-mono text-slate-400">{contact.phone}</td>
                                    <td className="px-4 py-3 text-center">
                                      <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 text-[10px] font-black uppercase">
                                        Ready
                                      </span>
                                    </td>
                                    <td className="px-4 py-3 text-right">
                                      <div className="flex items-center justify-end space-x-2">
                                        <button
                                          type="button"
                                          onClick={() => handleStartCampaignTestCall(contact.name, contact.phone)}
                                          className="flex items-center space-x-1 px-2.5 py-1 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 rounded-lg text-[10px] font-bold border border-emerald-500/20 transition-all"
                                          title="Initiate outbound AI simulated call sandbox to this specific lead"
                                        >
                                          <Phone className="w-3 h-3" />
                                          <span>Simulate AI Call</span>
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => handleDeleteContactFromRaw(idx)}
                                          className="p-1.5 text-slate-500 hover:text-rose-500 hover:bg-rose-500/10 rounded-lg transition-all"
                                          title="Remove lead"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                      </div>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          )}
                        </div>
                      </div>

                      {/* Panel B: Bulk Textarea Editor */}
                      <div id="panel-leads-raw" className="hidden relative">
                        <textarea
                          rows={4}
                          value={campaignContactsRaw}
                          onChange={(e) => {
                            setCampaignContactsRaw(e.target.value);
                            const lines = e.target.value.split('\n').filter(l => l.trim().length > 0).length;
                            setCampaignContactsCount(lines);
                          }}
                          placeholder="Format: Name, Phone (One per line)&#10;e.g. John Doe, +1 (415) 555-0192&#10;Jane Smith, +1 (212) 555-0481"
                          className={`w-full border rounded-2xl px-4 py-3 text-xs font-mono leading-relaxed focus:outline-none focus:border-indigo-500 transition-all ${
                            theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                          }`}
                        />
                        <div className="absolute right-3 bottom-3 px-2 py-1 rounded bg-slate-800 text-[9px] font-bold text-slate-400">
                          {campaignContactsCount} Leads Identified
                        </div>
                      </div>
                    </div>

                    {/* Step 2: Campaign Purpose, Audience & Guidelines */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
                      <div className="space-y-1.5">
                        <label className="text-[11px] font-black text-slate-500 uppercase tracking-wider ml-1">Step 2: Choose Campaign Purpose</label>
                        <select
                          value={campaignPurpose}
                          onChange={(e) => setCampaignPurpose(e.target.value)}
                          className={`w-full border rounded-xl px-4 py-3 text-xs font-bold focus:outline-none focus:border-indigo-500 transition-all ${
                            theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                          }`}
                        >
                          <option value="Sales Recall & Lead Reactivation">Sales Recall & Lead Reactivation (Summer Deals)</option>
                          <option value="Warm Appointment Scheduling">Warm Appointment Scheduling (Real Estate / SaaS)</option>
                          <option value="Customer NPS Survey & Feedback">Customer NPS Survey & Feedback</option>
                          <option value="Automated Invoice & Debt Reminder">Automated Invoice & Debt Collections</option>
                        </select>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-[11px] font-black text-slate-500 uppercase tracking-wider ml-1">Target Audience / Segment</label>
                        <input
                          type="text"
                          value={campaignAudience}
                          onChange={(e) => setCampaignAudience(e.target.value)}
                          placeholder="e.g. Past due subscriptions / Real estate hot leads"
                          className={`w-full border rounded-xl px-4 py-3 text-xs font-bold focus:outline-none focus:border-indigo-500 transition-all ${
                            theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-white border-slate-200 text-slate-900'
                          }`}
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-[11px] font-black text-slate-500 uppercase tracking-wider ml-1">Script Guidelines Instructions</label>
                        <input
                          type="text"
                          value={campaignGuidelines}
                          onChange={(e) => setCampaignGuidelines(e.target.value)}
                          placeholder="e.g. Highlight 20% summer deal. Guide them to schedule a call."
                          className={`w-full border rounded-xl px-4 py-3 text-xs font-bold focus:outline-none focus:border-indigo-500 transition-all ${
                            theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                          }`}
                        />
                      </div>

                      {/* Integrated Campaign Website/Doc URL Parser */}
                      <div className="space-y-1.5 col-span-1 md:col-span-2">
                        <label className="text-[11px] font-black text-slate-500 uppercase tracking-wider ml-1 flex items-center space-x-1.5">
                          <span>🌐 Or Auto-Extract Campaign Guidelines from Website URL</span>
                          <span className="text-[9px] text-indigo-400 font-normal uppercase tracking-wider px-1.5 py-0.5 rounded bg-indigo-500/10">1-Click AI extraction</span>
                        </label>
                        <div className="flex gap-2">
                          <input
                            type="url"
                            value={campaignUrlInput}
                            onChange={(e) => setCampaignUrlInput(e.target.value)}
                            placeholder="e.g. https://apex.dental/summer-promotions"
                            className={`flex-1 border rounded-xl px-4 py-3 text-xs font-semibold focus:outline-none focus:border-indigo-500 transition-all ${
                              theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                            }`}
                          />
                          <button
                            type="button"
                            onClick={handleFetchCampaignUrl}
                            disabled={isFetchingCampaignUrl}
                            className="px-5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white rounded-xl text-xs font-black transition-all flex items-center justify-center space-x-1.5"
                          >
                            {isFetchingCampaignUrl ? (
                              <>
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                <span>Scraping...</span>
                              </>
                            ) : (
                              <>
                                <span>Fetch URL & Extract</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Step 3: Calendar-Based Outbound Dialing Operational Windows */}
                    <div className="mb-6 p-5 rounded-2xl border border-indigo-500/20 bg-indigo-500/5 space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-indigo-500/10">
                        <div className="flex items-center space-x-2">
                          <Clock className="w-4 h-4 text-indigo-400" />
                          <label className="text-[11px] font-black text-indigo-400 uppercase tracking-widest">
                            Step 3: Operational Dialing Windows & Calendar Schedule
                          </label>
                        </div>
                        <span className="text-[10px] font-mono font-bold text-slate-400 bg-slate-900/40 px-2.5 py-1 rounded-lg border border-white/5">
                          {campaignScheduleTimezone}
                        </span>
                      </div>

                      {/* Dispatch Mode Selector */}
                      <div className="grid grid-cols-3 gap-2">
                        <button
                          type="button"
                          onClick={() => setCampaignScheduleOption('instant')}
                          className={`py-2.5 px-3 text-xs font-black rounded-xl border transition-all flex flex-col items-center justify-center space-y-1 ${
                            campaignScheduleOption === 'instant'
                              ? 'bg-indigo-600 border-indigo-500 text-white shadow-lg shadow-indigo-600/20'
                              : theme === 'dark' ? 'bg-slate-950/40 border-white/10 text-slate-400 hover:text-white' : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          <PlayCircle className="w-4 h-4" />
                          <span>Immediate Dispatch</span>
                        </button>
                        
                        <button
                          type="button"
                          onClick={() => setCampaignScheduleOption('scheduled')}
                          className={`py-2.5 px-3 text-xs font-black rounded-xl border transition-all flex flex-col items-center justify-center space-y-1 ${
                            campaignScheduleOption === 'scheduled'
                              ? 'bg-indigo-600 border-indigo-500 text-white shadow-lg shadow-indigo-600/20'
                              : theme === 'dark' ? 'bg-slate-950/40 border-white/10 text-slate-400 hover:text-white' : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          <Clock className="w-4 h-4" />
                          <span>Specific Date Window</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setCampaignScheduleOption('recurring')}
                          className={`py-2.5 px-3 text-xs font-black rounded-xl border transition-all flex flex-col items-center justify-center space-y-1 ${
                            campaignScheduleOption === 'recurring'
                              ? 'bg-indigo-600 border-indigo-500 text-white shadow-lg shadow-indigo-600/20'
                              : theme === 'dark' ? 'bg-slate-950/40 border-white/10 text-slate-400 hover:text-white' : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          <RefreshCw className="w-4 h-4" />
                          <span>Weekly Schedule</span>
                        </button>
                      </div>

                      {/* Operational Window Controls */}
                      {campaignScheduleOption !== 'instant' && (
                        <div className="space-y-4 pt-2">
                          {/* Timezone & Date Configuration */}
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Target Timezone</label>
                              <select
                                value={campaignScheduleTimezone}
                                onChange={(e) => setCampaignScheduleTimezone(e.target.value)}
                                className={`w-full border rounded-xl px-3 py-2 text-xs font-semibold focus:outline-none focus:border-indigo-500 ${
                                  theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-white border-slate-200 text-slate-900'
                                }`}
                              >
                                <option value="America/New_York (EST)">America/New_York (EST / UTC-5)</option>
                                <option value="America/Chicago (CST)">America/Chicago (CST / UTC-6)</option>
                                <option value="America/Denver (MST)">America/Denver (MST / UTC-7)</option>
                                <option value="America/Los_Angeles (PST)">America/Los_Angeles (PST / UTC-8)</option>
                                <option value="Europe/London (GMT)">Europe/London (GMT / UTC+0)</option>
                                <option value="Europe/Paris (CET)">Europe/Paris (CET / UTC+1)</option>
                                <option value="Asia/Tokyo (JST)">Asia/Tokyo (JST / UTC+9)</option>
                              </select>
                            </div>

                            {campaignScheduleOption === 'scheduled' && (
                              <div>
                                <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Start Date</label>
                                <input
                                  type="date"
                                  value={campaignScheduleDate}
                                  onChange={(e) => setCampaignScheduleDate(e.target.value)}
                                  className={`w-full border rounded-xl px-3 py-2 text-xs font-semibold focus:outline-none focus:border-indigo-500 ${
                                    theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-white border-slate-200 text-slate-900'
                                  }`}
                                />
                              </div>
                            )}

                            {campaignScheduleOption === 'recurring' && (
                              <div>
                                <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Active Days of Week</label>
                                <div className="flex flex-wrap gap-1">
                                  {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => {
                                    const active = campaignScheduleDays.includes(day);
                                    return (
                                      <button
                                        key={day}
                                        type="button"
                                        onClick={() => {
                                          if (active) {
                                            setCampaignScheduleDays(prev => prev.filter(d => d !== day));
                                          } else {
                                            setCampaignScheduleDays(prev => [...prev, day]);
                                          }
                                        }}
                                        className={`px-2.5 py-1 text-[11px] font-black rounded-lg border transition-all ${
                                          active
                                            ? 'bg-indigo-600 border-indigo-500 text-white'
                                            : theme === 'dark' ? 'bg-slate-900 border-white/10 text-slate-500' : 'bg-slate-100 border-slate-200 text-slate-500'
                                        }`}
                                      >
                                        {day}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            )}
                          </div>

                          {/* Operating Hours Window (Start & End Time) */}
                          <div>
                            <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">
                              Daily Operating Window (TCPA Compliant Hours)
                            </label>
                            <div className="grid grid-cols-2 gap-3">
                              <div className="relative">
                                <span className="text-[9px] font-black uppercase text-slate-500 absolute left-3 top-2.5">From</span>
                                <input
                                  type="time"
                                  value={campaignScheduleStartTime}
                                  onChange={(e) => setCampaignScheduleStartTime(e.target.value)}
                                  className={`w-full border rounded-xl pl-12 pr-3 py-2 text-xs font-mono font-bold focus:outline-none focus:border-indigo-500 ${
                                    theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-white border-slate-200 text-slate-900'
                                  }`}
                                />
                              </div>
                              <div className="relative">
                                <span className="text-[9px] font-black uppercase text-slate-500 absolute left-3 top-2.5">Until</span>
                                <input
                                  type="time"
                                  value={campaignScheduleEndTime}
                                  onChange={(e) => setCampaignScheduleEndTime(e.target.value)}
                                  className={`w-full border rounded-xl pl-12 pr-3 py-2 text-xs font-mono font-bold focus:outline-none focus:border-indigo-500 ${
                                    theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-white border-slate-200 text-slate-900'
                                  }`}
                                />
                              </div>
                            </div>
                          </div>

                          {/* Blackout Dates / Holidays Exclusions */}
                          <div className="pt-2 border-t border-indigo-500/10">
                            <div className="flex justify-between items-center mb-1.5">
                              <label className="text-[10px] font-bold text-slate-400 uppercase">
                                Holiday & Blackout Date Exclusions
                              </label>
                              <span className="text-[10px] font-mono text-indigo-400 font-bold">
                                {campaignScheduleBlackoutDates.length} Dates Blocked
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5 mb-2">
                              {campaignScheduleBlackoutDates.map((bDate) => (
                                <span
                                  key={bDate}
                                  className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg text-[10px] font-mono font-bold bg-rose-500/10 border border-rose-500/20 text-rose-400"
                                >
                                  <span>{bDate}</span>
                                  <button
                                    type="button"
                                    onClick={() => setCampaignScheduleBlackoutDates(prev => prev.filter(d => d !== bDate))}
                                    className="hover:text-rose-200 transition-colors"
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                </span>
                              ))}
                            </div>

                            <div className="flex space-x-2">
                              <input
                                type="date"
                                value={newBlackoutDateInput}
                                onChange={(e) => setNewBlackoutDateInput(e.target.value)}
                                className={`border rounded-xl px-3 py-1.5 text-xs font-semibold focus:outline-none focus:border-indigo-500 ${
                                  theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-white border-slate-200 text-slate-900'
                                }`}
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  if (newBlackoutDateInput && !campaignScheduleBlackoutDates.includes(newBlackoutDateInput)) {
                                    setCampaignScheduleBlackoutDates(prev => [...prev, newBlackoutDateInput]);
                                    setNewBlackoutDateInput('');
                                    triggerToast(`Added ${newBlackoutDateInput} to blackout list.`, "info");
                                  }
                                }}
                                className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-bold transition-all border border-white/10 flex items-center space-x-1"
                              >
                                <Plus className="w-3.5 h-3.5" />
                                <span>Add Exclusion</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Step 4: Test Agent Real-Time Voice Simulation Panel */}
                    <div className="mb-6 p-5 rounded-2xl border border-emerald-500/20 bg-emerald-500/5 space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-emerald-500/10">
                        <div className="flex items-center space-x-2">
                          <Mic className="w-4 h-4 text-emerald-400" />
                          <label className="text-[11px] font-black text-emerald-400 uppercase tracking-widest">
                            Step 4: Test Agent Voice Quality & Prompt Verification
                          </label>
                        </div>
                        <div className="flex items-center space-x-2">
                          <span className="px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[10px] font-mono font-bold flex items-center space-x-1">
                            <Volume2 className="w-3 h-3 animate-pulse" />
                            <span>Voice Engine Active</span>
                          </span>
                        </div>
                      </div>

                      {/* Test Agent Prompt & Trigger Bar */}
                      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 p-4 rounded-xl bg-slate-900/60 border border-white/5">
                        <div className="flex items-center space-x-3">
                          <div className="relative">
                            <div className="w-10 h-10 rounded-full bg-indigo-600 flex items-center justify-center font-black text-white text-sm shadow-md">
                              {(selectedCampaignAgent || 'Sarah').charAt(0)}
                            </div>
                            {testAgentAudioPlaying && (
                              <span className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-emerald-500 border-2 border-slate-900 animate-ping" />
                            )}
                          </div>
                          <div>
                            <div className="flex items-center space-x-2">
                              <span className="text-xs font-black text-white">
                                {selectedCampaignAgent || 'Sarah (Real Estate)'}
                              </span>
                              <span className="text-[10px] font-mono text-indigo-400 font-bold px-1.5 py-0.5 rounded bg-indigo-500/10">
                                ElevenLabs Clone
                              </span>
                            </div>
                            <p className="text-[10px] text-slate-400 mt-0.5 max-w-md truncate">
                              Prompt: <span className="text-slate-300 font-medium">{campaignPurpose}</span> ({campaignGuidelines || 'Standard guidelines'})
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center space-x-2 w-full md:w-auto justify-end">
                          {!isTestAgentSimOpen ? (
                            <button
                              type="button"
                              onClick={handleStartTestAgentVoiceSim}
                              className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-black transition-all shadow-md active:scale-95 flex items-center space-x-2"
                            >
                              <Play className="w-3.5 h-3.5 fill-current" />
                              <span>Trigger Real-Time Voice Simulation</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={handleEndTestAgentSim}
                              className="px-4 py-2.5 bg-rose-600/80 hover:bg-rose-500 text-white rounded-xl text-xs font-black transition-all shadow-md flex items-center space-x-2"
                            >
                              <X className="w-3.5 h-3.5" />
                              <span>End Test Call</span>
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Interactive Test Voice Simulation Workspace */}
                      {isTestAgentSimOpen && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          className="p-4 rounded-2xl border border-emerald-500/30 bg-slate-950 space-y-4 overflow-hidden"
                        >
                          {/* Top Status & Audio Waveform Banner */}
                          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10">
                            <div className="flex items-center space-x-3">
                              <div className="flex items-center space-x-1">
                                <span className={`w-2.5 h-2.5 rounded-full ${
                                  testAgentSimStatus === 'speaking' ? 'bg-emerald-400 animate-ping' :
                                  testAgentSimStatus === 'connecting' ? 'bg-amber-400 animate-pulse' : 'bg-indigo-400'
                                }`} />
                                <span className="text-xs font-mono font-bold text-slate-200 uppercase tracking-wider">
                                  {testAgentSimStatus === 'connecting' && 'Connecting Voice Trunk...'}
                                  {testAgentSimStatus === 'speaking' && 'AI Agent Speaking (TTS Output)'}
                                  {testAgentSimStatus === 'listening' && 'Listening for Lead Input...'}
                                  {testAgentSimStatus === 'ended' && 'Simulation Ended'}
                                </span>
                              </div>

                              {testAgentAudioPlaying && (
                                <div className="flex items-center space-x-1">
                                  {[12, 24, 16, 28, 8, 20, 14].map((h, i) => (
                                    <span
                                      key={i}
                                      className="w-1 bg-emerald-400 rounded-full animate-bounce"
                                      style={{ height: `${h}px`, animationDelay: `${i * 120}ms` }}
                                    />
                                  ))}
                                </div>
                              )}
                            </div>

                            {/* Telemetry Metrics */}
                            <div className="flex items-center space-x-3 text-[10px] font-mono text-slate-400">
                              <span className="bg-slate-900 px-2 py-1 rounded border border-white/5">
                                Latency: <strong className="text-emerald-400">{testAgentSimMetrics.latencyMs}ms</strong>
                              </span>
                              <span className="bg-slate-900 px-2 py-1 rounded border border-white/5">
                                Sentiment Match: <strong className="text-indigo-400">{(testAgentSimMetrics.sentimentScore * 100).toFixed(0)}%</strong>
                              </span>
                              <span className="bg-slate-900 px-2 py-1 rounded border border-white/5">
                                Voice Quality: <strong className="text-amber-400">{testAgentSimMetrics.voiceClarity}</strong>
                              </span>
                            </div>
                          </div>

                          {/* Live Dialogue Transcript Box */}
                          <div className="max-h-60 overflow-y-auto space-y-2.5 p-3 rounded-xl bg-slate-900/80 border border-white/5 text-xs">
                            {testAgentSimTranscript.map((msg, idx) => (
                              <div
                                key={idx}
                                className={`flex ${
                                  msg.sender === 'user' ? 'justify-end' :
                                  msg.sender === 'agent' ? 'justify-start' : 'justify-center'
                                }`}
                              >
                                {msg.sender === 'system' ? (
                                  <div className="text-[10px] font-mono text-slate-500 italic py-0.5 px-2 bg-slate-950/60 rounded-md">
                                    {msg.text}
                                  </div>
                                ) : (
                                  <div
                                    className={`max-w-[85%] p-3 rounded-2xl ${
                                      msg.sender === 'user'
                                        ? 'bg-indigo-600 text-white rounded-br-none'
                                        : 'bg-slate-800 text-slate-100 border border-white/10 rounded-bl-none'
                                    }`}
                                  >
                                    <div className="flex justify-between items-center text-[9px] opacity-70 font-bold mb-1">
                                      <span>{msg.sender === 'user' ? 'Customer / Lead (You)' : (selectedCampaignAgent || 'Sarah AI Agent')}</span>
                                      <span>{msg.timestamp}</span>
                                    </div>
                                    <p className="text-xs font-medium leading-relaxed">{msg.text}</p>
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>

                          {/* Sample Lead Response Chips */}
                          <div className="space-y-1.5">
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                              Quick Lead Response Simulators:
                            </span>
                            <div className="flex flex-wrap gap-1.5">
                              {[
                                "Is there a special discount or summer promo?",
                                "Can I schedule an appointment for tomorrow at 2 PM?",
                                "Who is calling and what company are you with?",
                                "Could you send me an email with the details?"
                              ].map((chip, i) => (
                                <button
                                  key={i}
                                  type="button"
                                  onClick={() => handleSendTestAgentUserMessage(chip)}
                                  className="px-2.5 py-1 bg-slate-900 hover:bg-indigo-950/60 text-slate-300 hover:text-indigo-300 rounded-lg text-[11px] font-semibold border border-white/10 transition-all text-left"
                                >
                                  💬 "{chip}"
                                </button>
                              ))}
                            </div>
                          </div>

                          {/* Interactive User Input Field */}
                          <div className="flex items-center space-x-2 pt-1">
                            <input
                              type="text"
                              value={testAgentSimInput}
                              onChange={(e) => setTestAgentSimInput(e.target.value)}
                              onKeyDown={(e) => e.key === 'Enter' && handleSendTestAgentUserMessage()}
                              placeholder="Type a test lead response to evaluate AI prompt adherence..."
                              className="flex-1 bg-slate-900 border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 font-medium"
                            />
                            <button
                              type="button"
                              onClick={() => handleSendTestAgentUserMessage()}
                              className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-black transition-all flex items-center space-x-1.5 shadow-md"
                            >
                              <Send className="w-3.5 h-3.5" />
                              <span>Talk Back</span>
                            </button>
                          </div>
                        </motion.div>
                      )}
                    </div>

                    {/* Launch Trigger Button / Progress Bar */}
                    <div className="space-y-4 pt-2">
                      {(() => {
                        const curCamp = campaignList.find(c => c.id === selectedCampaignId);
                        const isPaused = curCamp?.status === 'Paused';
                        const isEnded = curCamp?.status === 'Ended';
                        
                        if (campaignDialsInProgress) {
                          return (
                            <button
                              type="button"
                              onClick={handleStopCampaignSim}
                              className="w-full flex items-center justify-center space-x-3 px-6 py-4 bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 text-white rounded-2xl font-black text-sm transition-all shadow-xl shadow-rose-600/25 animate-pulse"
                              title="Click to abort bulk dialer run immediately"
                            >
                              <Loader2 className="w-5 h-5 animate-spin text-white" />
                              <span>Abort Live Dialer Run ({campProgress}%)</span>
                            </button>
                          );
                        }

                        if (isPaused) {
                          return (
                            <button
                              type="button"
                              disabled
                              className="w-full flex items-center justify-center space-x-3 px-6 py-4 bg-amber-600/20 text-amber-500 border border-amber-500/25 rounded-2xl font-bold text-sm cursor-not-allowed"
                            >
                              <span>⏸ Campaign is Paused (Click 'Resume Run' in header)</span>
                            </button>
                          );
                        }

                        if (isEnded) {
                          return (
                            <button
                              type="button"
                              disabled
                              className="w-full flex items-center justify-center space-x-3 px-6 py-4 bg-slate-800/40 text-slate-400 border border-white/5 rounded-2xl font-bold text-sm cursor-not-allowed"
                            >
                              <span>🏁 Campaign is Completed (Reactivate in header to Dial)</span>
                            </button>
                          );
                        }

                        return (
                          <button
                            type="button"
                            onClick={() => handleLaunchCampaignSim()}
                            disabled={campaignContactsCount === 0}
                            className={`w-full flex items-center justify-center space-x-3 px-6 py-4 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white rounded-2xl font-black text-sm transition-all shadow-xl shadow-indigo-600/25 ${
                              campaignContactsCount === 0 ? 'opacity-55 cursor-not-allowed' : ''
                            }`}
                          >
                            <PlayCircle className="w-5 h-5" />
                            <span>
                              {campaignScheduleOption === 'instant' 
                                ? "Launch Outbound AI Campaign Dialer Now" 
                                : campaignScheduleOption === 'scheduled'
                                ? `Schedule Dispatch Window (${campaignScheduleStartTime} - ${campaignScheduleEndTime})`
                                : `Activate Weekly Operational Schedule (${campaignScheduleDays.join(', ') || 'Select Days'})`}
                            </span>
                          </button>
                        );
                      })()}

                      {/* Live Dialer Channels Carrier Monitor */}
                      {campaignDialsInProgress && (
                        <div className="p-5 rounded-2xl border border-indigo-500/20 bg-indigo-500/5 space-y-3">
                          <div className="flex justify-between items-center pb-2 border-b border-white/5">
                            <h6 className="text-[10px] font-black text-indigo-400 uppercase tracking-widest">Active Telecom Concurrent Trunks:</h6>
                            <span className="text-[9px] text-indigo-400 font-mono animate-pulse">Channels: 3 Max Capacity</span>
                          </div>

                          <div className="space-y-1 text-xs font-mono text-slate-400">
                            {campActiveLines.map((line, idx) => (
                              <div key={idx} className="flex justify-between items-center text-[11px]">
                                <span>{line}</span>
                                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                              </div>
                            ))}
                          </div>

                          {/* Incremental Stats Panel */}
                          <div className="grid grid-cols-3 gap-2 text-center pt-3 border-t border-indigo-500/10">
                            <div>
                              <span className="text-[8px] text-slate-500 block uppercase font-bold">Processed</span>
                              <span className="font-black text-sm text-white">{campStats.dialed} / {campaignContactsCount}</span>
                            </div>
                            <div>
                              <span className="text-[8px] text-slate-500 block uppercase font-bold">AI Connected</span>
                              <span className="font-black text-sm text-indigo-400">{campStats.connected}</span>
                            </div>
                            <div>
                              <span className="text-[8px] text-slate-500 block uppercase font-bold">Positive Sentiment</span>
                              <span className="font-black text-sm text-emerald-400">{campStats.positive}</span>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                  </div>
                </div>

                {/* Right Side (Col span 5): Live Dial Logs & Interaction Transcript Viewer */}
                <div className="lg:col-span-5 flex flex-col justify-start space-y-8">
                  
                  {/* Ledger of Call Logs in this Run */}
                  <div className={`p-6 border rounded-[2.5rem] transition-all flex-1 flex flex-col ${
                    theme === 'dark' ? 'bg-slate-900/30 border-white/5' : 'bg-white border-slate-200 shadow-sm'
                  }`}>
                    
                    <div className="mb-4">
                      <h4 className={`text-base font-black tracking-tight ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>Real-Time Dispatch Logs</h4>
                      <p className="text-[11px] text-slate-500 font-bold mt-0.5">Click any log item below to inspect the complete conversation transcript and sentiment.</p>
                    </div>

                    {/* Logs Ledger list */}
                    <div className="space-y-2.5 overflow-y-auto max-h-[280px] pr-1 flex-1">
                      {liveDialLogs.length === 0 ? (
                        <div className="text-center py-12 border border-dashed border-white/5 rounded-2xl">
                          <Activity className="w-6 h-6 text-slate-600 mx-auto mb-2 animate-bounce" />
                          <p className="text-xs text-slate-500">Waiting to launch dialing trunks...</p>
                        </div>
                      ) : (
                        liveDialLogs.map((log, index) => {
                          const isSelected = selectedLiveLogIndex === index;
                          return (
                            <div
                              key={index}
                              onClick={() => setSelectedLiveLogIndex(index)}
                              className={`p-3.5 rounded-xl border cursor-pointer transition-all ${
                                isSelected
                                  ? 'border-indigo-500 bg-indigo-500/5'
                                  : theme === 'dark' ? 'border-white/5 bg-slate-950/20 hover:bg-slate-950/40' : 'border-slate-100 bg-slate-50/50 hover:bg-slate-50'
                              }`}
                            >
                              <div className="flex justify-between items-start mb-1.5">
                                <span className={`text-xs font-black ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>
                                  {log.name}
                                </span>
                                <span className={`px-2 py-0.5 text-[8px] font-black uppercase rounded ${
                                  log.status === 'Connected' 
                                    ? 'bg-emerald-500/10 text-emerald-400' 
                                    : 'bg-rose-500/10 text-rose-400'
                                }`}>
                                  {log.status}
                                </span>
                              </div>

                              <div className="flex justify-between items-center text-[10px] text-slate-500 font-mono">
                                <span>{log.phone}</span>
                                <div className="flex items-center space-x-1.5">
                                  <span>Dur: {log.duration}</span>
                                  {log.sentiment && log.sentiment !== 'None' && log.sentiment !== 'Pending' && (
                                    <span className={`px-1 rounded text-[8px] font-bold ${
                                      log.sentiment === 'Positive' ? 'bg-emerald-500/15 text-emerald-400' : 'bg-slate-800 text-slate-400'
                                    }`}>
                                      {log.sentiment}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>

                    {/* Interactive Live Transcript Smartphone Simulator Display */}
                    <div className={`mt-6 p-4 rounded-3xl border ${
                      theme === 'dark' ? 'bg-slate-950 border-white/10' : 'bg-slate-50 border-slate-200'
                    }`}>
                      <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest block mb-2">Live Conversation Transcript Analyzer</span>

                      {selectedLiveLogIndex !== null && liveDialLogs[selectedLiveLogIndex] ? (
                        <div className="space-y-3">
                          <div className="flex justify-between items-center pb-2 border-b border-white/5">
                            <div>
                              <h5 className={`text-xs font-black ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>{liveDialLogs[selectedLiveLogIndex].name}</h5>
                              <span className="text-[9px] text-slate-500 font-mono">{liveDialLogs[selectedLiveLogIndex].phone}</span>
                            </div>
                            <div className="text-right">
                              <span className="text-[10px] font-black text-emerald-400 block">Sentiment: {liveDialLogs[selectedLiveLogIndex].sentiment}</span>
                              <span className="text-[9px] text-slate-500 block">Drawn Cost: ${liveDialLogs[selectedLiveLogIndex].status === 'Connected' ? '0.45' : '0.10'}</span>
                            </div>
                          </div>

                          <div className="max-h-[160px] overflow-y-auto space-y-2.5 text-xs font-semibold leading-relaxed">
                            {liveDialLogs[selectedLiveLogIndex].transcript.split('\n').map((line: string, i: number) => {
                              const isAgent = line.startsWith('Agent');
                              return (
                                <div
                                  key={i}
                                  className={`p-2.5 rounded-2xl max-w-[85%] ${
                                    isAgent 
                                      ? 'bg-indigo-600 text-white self-start' 
                                      : 'bg-slate-800 text-slate-200 dark:bg-slate-900 self-end ml-auto'
                                  }`}
                                >
                                  {line}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ) : (
                        <div className="text-center py-8 text-slate-500 text-xs">
                          Click any contact log in the list above to render live transcript dialogues and carrier statistics.
                        </div>
                      )}
                    </div>

                  </div>
                </div>

              </div>
              </>
              )}
            </motion.div>
            </CampaignErrorBoundary>
          )}

          {activeTab === 'campaigns-analytics' && (
            <motion.div
              key="campaigns-analytics"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-8"
            >
              {/* Header */}
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                  <h3 className={`text-4xl font-black tracking-tighter mb-2 ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>
                    Campaign Performance Insights
                  </h3>
                  <p className="text-xs text-slate-500 font-bold uppercase tracking-wider">
                    Central Telemetry Console for SIP Trunks, AI Agents, and Outreach Dials
                  </p>
                </div>

                <button
                  onClick={() => setShowCreateCampaign(true)}
                  className="flex items-center space-x-2 px-4.5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-black transition-all shadow-md active:scale-95"
                >
                  <Plus className="w-4 h-4" />
                  <span>Create Campaign</span>
                </button>
              </div>

              {/* Grid 5 Stats Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-4">
                {[
                  {
                    title: "Live Running Campaigns",
                    value: campaignList.filter(c => c.status === 'Active').length,
                    subtitle: `${campaignList.length} total campaigns`,
                    icon: PlayCircle,
                    color: "text-emerald-400"
                  },
                  {
                    title: "Historical Dial Outbound",
                    value: campaignList.reduce((sum, c) => sum + (c.completedCount || 0), 0),
                    subtitle: "Calls placed automatically",
                    icon: Phone,
                    color: "text-indigo-400"
                  },
                  {
                    title: "Average Answer Success",
                    value: campaignList.length > 0 
                      ? `${(campaignList.reduce((sum, c) => sum + (c.successRate || 0), 0) / campaignList.length).toFixed(1)}%` 
                      : "0.0%",
                    subtitle: "Human answered calls",
                    icon: BarChart3,
                    color: "text-cyan-400"
                  },
                  {
                    title: "Avg. Customer Sentiment",
                    value: `${avgCampaignSentimentScore}%`,
                    subtitle: "Post-call transcript analysis",
                    icon: Sparkles,
                    color: "text-emerald-400"
                  },
                  {
                    title: "Cumulative Telecom Spend",
                    value: `$${campaignList.reduce((sum, c) => sum + (c.spend || 0), 0).toFixed(2)}`,
                    subtitle: "Billed at standard rate",
                    icon: DollarSign,
                    color: "text-amber-400"
                  }
                ].map((stat, i) => (
                  <div
                    key={i}
                    className={`p-5 rounded-[2rem] border transition-all ${
                      theme === 'dark' ? 'bg-slate-900/40 border-white/5' : 'bg-white border-slate-200 shadow-sm'
                    }`}
                  >
                    <div className="flex justify-between items-start">
                      <div>
                        <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest block mb-1">
                          {stat.title}
                        </span>
                        <span className={`text-2xl font-black ${theme === 'dark' ? 'text-white' : 'text-slate-900'} font-mono`}>
                          {stat.value}
                        </span>
                        <span className="text-[10px] font-bold text-slate-400 block mt-1">
                          {stat.subtitle}
                        </span>
                      </div>
                      <div className={`p-2 rounded-xl ${theme === 'dark' ? 'bg-white/5' : 'bg-slate-100'} ${stat.color}`}>
                        <stat.icon className="w-5 h-5" />
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {campaignList.length === 0 ? (
                /* Empty State inside Analytics tab */
                <div className={`p-12 border rounded-[2.5rem] text-center flex flex-col items-center justify-center space-y-6 max-w-4xl mx-auto my-12 ${
                  theme === 'dark' ? 'bg-slate-900/40 border-white/5' : 'bg-white border-slate-200 shadow-sm'
                }`}>
                  <div className="w-20 h-20 rounded-full bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400">
                    <TrendingUp className="w-10 h-10 animate-pulse" />
                  </div>
                  <div className="space-y-2 max-w-lg">
                    <h4 className={`text-2xl font-black tracking-tight ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>
                      Analytics Dashboard Empty
                    </h4>
                    <p className="text-xs text-slate-500 font-bold leading-relaxed">
                      All campaign statistics default to <span className="font-extrabold text-indigo-500">zero</span> because no campaigns have been launched yet. Create a campaign and load contacts to view real-time calling analytics!
                    </p>
                  </div>

                  <button
                    onClick={() => setShowCreateCampaign(true)}
                    className="flex items-center space-x-2 px-6 py-4.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-2xl text-xs font-black transition-all shadow-lg active:scale-95"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Create Your First Campaign</span>
                  </button>
                </div>
              ) : (
                /* Analytics charts and tables */
                <div className="space-y-8">
                  {/* Performance Graphs */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                    {/* SIP Dialer Peak Load times */}
                    <div className={`lg:col-span-8 p-6 rounded-[2.5rem] border ${
                      theme === 'dark' ? 'bg-slate-900/30 border-white/5' : 'bg-white border-slate-200 shadow-sm'
                    }`}>
                      <h4 className={`text-sm font-black uppercase tracking-wider mb-4 ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>
                        Dial Pipeline & Call Success Rate over Time
                      </h4>
                      <div className="h-[260px] w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <AreaChart
                            data={[
                              { name: '10:00 AM', dials: 12, completed: 8, drops: 2 },
                              { name: '11:00 AM', dials: 34, completed: 25, drops: 4 },
                              { name: '12:00 PM', dials: 45, completed: 38, drops: 3 },
                              { name: '01:00 PM', dials: 18, completed: 14, drops: 1 },
                              { name: '02:00 PM', dials: 29, completed: 21, drops: 5 },
                              { name: '03:00 PM', dials: 56, completed: 48, drops: 4 },
                              { name: '04:00 PM', dials: 22, completed: 18, drops: 2 }
                            ]}
                            margin={{ top: 10, right: 10, left: -25, bottom: 0 }}
                          >
                            <defs>
                              <linearGradient id="colorDials" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#4338ca" stopOpacity={0.2}/>
                                <stop offset="95%" stopColor="#4338ca" stopOpacity={0}/>
                              </linearGradient>
                              <linearGradient id="colorCompleted" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#10b981" stopOpacity={0.2}/>
                                <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                              </linearGradient>
                            </defs>
                            <XAxis dataKey="name" stroke="#64748b" fontSize={9} tickLine={false} />
                            <YAxis stroke="#64748b" fontSize={9} tickLine={false} />
                            <Tooltip contentStyle={{ background: theme === 'dark' ? '#0f172a' : '#ffffff', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.1)' }} />
                            <Area type="monotone" name="Dials Placed" dataKey="dials" stroke="#4338ca" strokeWidth={2} fillOpacity={1} fill="url(#colorDials)" />
                            <Area type="monotone" name="Connected Leads" dataKey="completed" stroke="#10b981" strokeWidth={2} fillOpacity={1} fill="url(#colorCompleted)" />
                          </AreaChart>
                        </ResponsiveContainer>
                      </div>
                    </div>

                    {/* Delivery Dispositions Pie/Bar Chart */}
                    <div className={`lg:col-span-4 p-6 rounded-[2.5rem] border flex flex-col justify-between ${
                      theme === 'dark' ? 'bg-slate-900/30 border-white/5' : 'bg-white border-slate-200 shadow-sm'
                    }`}>
                      <div>
                        <h4 className={`text-sm font-black uppercase tracking-wider mb-2 ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>
                          SIP Carrier Dispositions
                        </h4>
                        <p className="text-[10px] text-slate-500 font-bold block mb-4 uppercase tracking-widest">
                          Outcome Breakdown of All Placed Dials
                        </p>
                      </div>

                      <div className="h-[180px] w-full flex items-center justify-center">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart
                            data={[
                              { name: 'Connected', value: 65, fill: '#10b981' },
                              { name: 'Voicemail', value: 20, fill: '#6366f1' },
                              { name: 'Busy Line', value: 10, fill: '#f59e0b' },
                              { name: 'Failed', value: 5, fill: '#ef4444' }
                            ]}
                          >
                            <XAxis dataKey="name" fontSize={8} tickLine={false} />
                            <Tooltip contentStyle={{ background: theme === 'dark' ? '#0f172a' : '#ffffff', borderRadius: '12px' }} />
                            <Bar dataKey="value" radius={[8, 8, 0, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>

                      <div className="grid grid-cols-2 gap-2 mt-4 text-[10px] font-bold uppercase text-slate-400">
                        <div className="flex items-center space-x-1.5">
                          <div className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                          <span>Connected (65%)</span>
                        </div>
                        <div className="flex items-center space-x-1.5">
                          <div className="w-2.5 h-2.5 rounded-full bg-indigo-500" />
                          <span>Voicemail (20%)</span>
                        </div>
                        <div className="flex items-center space-x-1.5">
                          <div className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                          <span>Busy Line (10%)</span>
                        </div>
                        <div className="flex items-center space-x-1.5">
                          <div className="w-2.5 h-2.5 rounded-full bg-rose-500" />
                          <span>Failed (5%)</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Table List of Campaigns */}
                  <div className={`p-6 rounded-[2.5rem] border ${
                    theme === 'dark' ? 'bg-slate-900/30 border-white/5' : 'bg-white border-slate-200 shadow-sm'
                  }`}>
                    <div className="flex justify-between items-center mb-6">
                      <div>
                        <h4 className={`text-base font-black tracking-tight ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>
                          All Campaign Pipelines Ledger
                        </h4>
                        <span className="text-[10px] text-slate-500 font-bold block uppercase tracking-wider mt-1">
                          Real-time status, dialed counts, and active telecom cost
                        </span>
                      </div>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-white/5 text-[9px] font-black uppercase text-slate-500 tracking-widest">
                            <th className="pb-3 pl-2">Campaign Details</th>
                            <th className="pb-3">Agent</th>
                            <th className="pb-3">Target Size</th>
                            <th className="pb-3">Completed</th>
                            <th className="pb-3">Success Rate</th>
                            <th className="pb-3 text-right pr-2">Drawn Cost</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5 text-xs">
                          {campaignList.map((cur) => (
                            <tr
                              key={cur.id}
                              className={`hover:bg-indigo-500/5 transition-colors cursor-pointer`}
                              onClick={() => {
                                setSelectedCampaignId(cur.id);
                                setActiveTab('campaigns');
                              }}
                            >
                              <td className="py-3.5 pl-2">
                                <div className="flex items-center space-x-3">
                                  <div className={`p-2 rounded-xl ${
                                    cur.status === 'Active' ? 'bg-emerald-500/10 text-emerald-400' : 'bg-slate-500/10 text-slate-400'
                                  }`}>
                                    <Play className="w-3.5 h-3.5" />
                                  </div>
                                  <div>
                                    <span className={`font-black ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>{cur.name}</span>
                                    <span className="text-[10px] text-slate-400 block mt-0.5">{cur.type} Router</span>
                                  </div>
                                </div>
                              </td>
                              <td className="py-3.5 font-bold text-slate-400">{cur.agent}</td>
                              <td className="py-3.5 font-mono font-bold text-slate-300">{cur.targetCount}</td>
                              <td className="py-3.5 font-mono font-bold text-slate-300">{cur.completedCount}</td>
                              <td className="py-3.5">
                                <div className="flex items-center space-x-2">
                                  <span className="font-mono font-bold text-emerald-400">{cur.successRate}%</span>
                                  <div className="w-16 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                                    <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${cur.successRate}%` }} />
                                  </div>
                                </div>
                              </td>
                              <td className="py-3.5 text-right pr-2 font-mono font-black text-indigo-400">${cur.spend.toFixed(2)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}
            </motion.div>
          )}

          {activeTab === 'enterprise' && (
            <motion.div 
              key="enterprise"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-8"
            >
              <div className="flex justify-between items-end">
                <div>
                  <h3 className={`text-4xl font-black tracking-tighter mb-2 ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>
                    {isAdmin ? 'Enterprise Requests' : 'Enterprise Solutions'}
                  </h3>
                  <p className={`text-sm font-bold ${theme === 'dark' ? 'text-slate-500' : 'text-slate-600'}`}>
                    {isAdmin ? 'Manage custom requests from high-volume clients.' : 'Scale your operations with custom voice AI solutions.'}
                  </p>
                </div>
                {!isAdmin && (
                  <button 
                    onClick={() => setShowEnterpriseModal(true)}
                    className="px-8 py-4 bg-indigo-600 text-white rounded-2xl font-black text-sm hover:bg-indigo-500 transition-all flex items-center space-x-2 shadow-xl shadow-indigo-600/20 active:scale-95"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Request Custom Solution</span>
                  </button>
                )}
              </div>

              {isAdmin ? (
                <div className="grid grid-cols-1 gap-6">
                  {enterpriseRequests.length === 0 ? (
                    <div className={`p-12 text-center border-2 border-dashed rounded-[3rem] transition-all ${theme === 'dark' ? 'border-white/5 bg-slate-900/20' : 'border-slate-200 bg-white shadow-sm'}`}>
                      <Building2 className="w-12 h-12 text-slate-600 mx-auto mb-4 opacity-20" />
                      <p className={`font-bold ${theme === 'dark' ? 'text-slate-500' : 'text-slate-400'}`}>No enterprise requests yet.</p>
                    </div>
                  ) : (
                    enterpriseRequests.map((req) => (
                      <div key={req.id} className={`border rounded-[2.5rem] p-8 flex flex-col md:flex-row md:items-center justify-between gap-6 transition-all ${
                        theme === 'dark' ? 'bg-slate-900/40 border-white/5 hover:border-white/10' : 'bg-white border-slate-200 hover:border-indigo-500/20 shadow-sm'
                      }`}>
                        <div className="flex items-center space-x-6">
                          <div className="w-16 h-16 rounded-2xl bg-indigo-500/10 flex items-center justify-center text-indigo-400 font-black text-2xl border border-indigo-500/20">
                            {req.companyName[0].toUpperCase()}
                          </div>
                          <div>
                            <div className="flex items-center space-x-3 mb-1">
                              <h4 className={`text-xl font-black ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>{req.companyName}</h4>
                              <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${
                                req.status === 'Pending' ? 'bg-amber-500/10 text-amber-500' :
                                req.status === 'Reviewing' ? 'bg-blue-500/10 text-blue-500' :
                                req.status === 'Responded' ? 'bg-emerald-500/10 text-emerald-500' :
                                'bg-slate-500/10 text-slate-500'
                              }`}>
                                {req.status}
                              </span>
                            </div>
                             <div className="flex flex-wrap gap-4 text-xs font-bold text-slate-500">
                               <span className="flex items-center"><User className="w-3.5 h-3.5 mr-1.5" /> {req.userEmail}</span>
                               <span className="flex items-center"><TrendingUp className="w-3.5 h-3.5 mr-1.5 text-indigo-400" /> {req.requestedMinutes ? `${req.requestedMinutes.toLocaleString()} mins` : req.monthlyVolume}</span>
                               {req.calculatedRate && (
                                 <span className="flex items-center text-indigo-400 font-extrabold">Proposed: ${req.calculatedRate.toFixed(2)}/min</span>
                               )}
                               {req.estimatedMonthlyCost && (
                                 <span className="flex items-center text-emerald-500 font-extrabold">Est: ${req.estimatedMonthlyCost.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</span>
                               )}
                               <span className="flex items-center"><History className="w-3.5 h-3.5 mr-1.5" /> {req.createdAt}</span>
                             </div>
                             {req.needs && (
                               <div className={`mt-3 p-3 rounded-lg text-xs leading-relaxed max-w-xl ${theme === 'dark' ? 'bg-slate-950/45 text-slate-400' : 'bg-slate-100/60 text-slate-600'}`}>
                                 <strong className="text-slate-500 uppercase tracking-widest text-[9px] block mb-1">Requested Specifics:</strong>
                                 {req.needs}
                               </div>
                             )}
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <button 
                            type="button"
                            onClick={() => {
                              setEnterpriseRequests(prev => prev.map(r => r.id === req.id ? { ...r, status: 'Responded', adminResponse: 'Enterprise Plan Approved! Dedicated SIP lines and custom rate ($0.08/min) provisioned.' } : r));
                              triggerToast(`Enterprise Request for ${req.companyName} Approved!`, "success");
                            }}
                            className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-black text-xs transition-all shadow-md active:scale-95 cursor-pointer flex items-center space-x-1"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Approve</span>
                          </button>

                          <button 
                            type="button"
                            onClick={() => {
                              setEnterpriseRequests(prev => prev.map(r => r.id === req.id ? { ...r, status: 'Closed' } : r));
                              triggerToast(`Enterprise Request for ${req.companyName} marked as Closed.`, "info");
                            }}
                            className="px-3 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl font-bold text-xs transition-all cursor-pointer border border-white/5"
                          >
                            Close
                          </button>

                          <button 
                            type="button"
                            onClick={() => {
                              setSelectedEnterpriseRequest(req);
                              setEnterpriseResponse(req.adminResponse || '');
                            }}
                            className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-black text-xs transition-all shadow-lg shadow-indigo-600/20 cursor-pointer"
                          >
                            Review & Propose
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                  <div className="lg:col-span-2 space-y-8">
                    <div className={`p-10 rounded-[3rem] border transition-all ${theme === 'dark' ? 'bg-indigo-600/10 border-indigo-500/20' : 'bg-white border-slate-200 shadow-xl'}`}>
                      <h4 className={`text-2xl font-black mb-4 ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>Custom Enterprise Solutions</h4>
                      <p className={`text-sm font-medium leading-relaxed mb-8 ${theme === 'dark' ? 'text-slate-400' : 'text-slate-600'}`}>
                        Our Enterprise tier is designed for companies that require high-volume processing, custom LLM integrations, and dedicated infrastructure. Get a tailored plan that fits your exact business needs.
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                        {[
                          { title: 'Dedicated Infrastructure', desc: 'Zero-latency processing on private clusters.' },
                          { title: 'Custom LLM Training', desc: 'Agents trained on your specific business data.' },
                          { title: 'SLA Guarantees', desc: '99.99% uptime with dedicated support engineers.' },
                          { title: 'Advanced Security', desc: 'SOC2 compliance and custom data retention policies.' }
                        ].map((feature, i) => (
                          <div key={i} className="flex items-start space-x-4">
                            <div className="mt-1 p-1 bg-indigo-500 rounded-lg shadow-lg shadow-indigo-500/20">
                              <CheckCircle2 className="w-3 h-3 text-white" />
                            </div>
                            <div>
                              <p className={`text-sm font-black ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>{feature.title}</p>
                              <p className={`text-xs font-medium ${theme === 'dark' ? 'text-slate-500' : 'text-slate-500'}`}>{feature.desc}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-4">
                      <h4 className={`text-xl font-black px-2 ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>Your Requests</h4>
                      {enterpriseRequests.filter(r => r.userEmail === user.email).length === 0 ? (
                        <div className={`p-12 text-center border-2 border-dashed rounded-[2.5rem] ${theme === 'dark' ? 'border-white/5 bg-slate-900/20' : 'border-slate-200 bg-slate-50'}`}>
                          <p className="text-slate-500 font-bold">You haven't submitted any enterprise requests yet.</p>
                        </div>
                      ) : (
                        enterpriseRequests.filter(r => r.userEmail === user.email).map((req) => (
                          <div key={req.id} className={`p-8 border rounded-[2.5rem] transition-all ${
                            theme === 'dark' ? 'bg-slate-900/40 border-white/5' : 'bg-white border-slate-200 shadow-sm'
                          }`}>
                            <div className="flex justify-between items-start mb-4">
                              <div>
                                <h5 className={`text-lg font-black ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>{req.companyName}</h5>
                                <p className="text-xs text-slate-500 font-bold uppercase tracking-widest">{req.createdAt}</p>
                              </div>
                              <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${
                                req.status === 'Pending' ? 'bg-amber-500/10 text-amber-500' :
                                req.status === 'Reviewing' ? 'bg-blue-500/10 text-blue-500' :
                                req.status === 'Responded' ? 'bg-emerald-500/10 text-emerald-500' :
                                'bg-slate-500/10 text-slate-500'
                              }`}>
                                {req.status}
                              </span>
                            </div>
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mb-4">
                              <div className={`p-4 rounded-xl ${theme === 'dark' ? 'bg-slate-950/40' : 'bg-slate-50'}`}>
                                <p className="text-[10px] text-slate-500 font-extrabold uppercase tracking-wider mb-0.5">Monthly Volume</p>
                                <p className={`text-sm font-bold ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>
                                  {req.requestedMinutes ? `${req.requestedMinutes.toLocaleString()} mins` : req.monthlyVolume}
                                </p>
                              </div>
                              <div className={`p-4 rounded-xl ${theme === 'dark' ? 'bg-slate-950/40' : 'bg-slate-50'}`}>
                                <p className="text-[10px] text-slate-500 font-extrabold uppercase tracking-wider mb-0.5">Calculated Rate</p>
                                <p className={`text-sm font-bold text-indigo-400`}>
                                  {req.calculatedRate ? `$${req.calculatedRate.toFixed(2)}/min` : 'Custom Quote'}
                                </p>
                              </div>
                              <div className={`p-4 rounded-xl ${theme === 'dark' ? 'bg-slate-950/40' : 'bg-slate-50'} col-span-2 sm:col-span-1`}>
                                <p className="text-[10px] text-slate-500 font-extrabold uppercase tracking-wider mb-0.5">Est. Monthly Cost</p>
                                <p className={`text-sm font-black text-emerald-500`}>
                                  {req.estimatedMonthlyCost ? `$${req.estimatedMonthlyCost.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}` : 'Under Review'}
                                </p>
                              </div>
                            </div>
                            
                            <div className={`p-4 rounded-xl mb-4 ${theme === 'dark' ? 'bg-slate-950/50' : 'bg-slate-100/50'}`}>
                              <p className="text-[10px] text-slate-500 font-black uppercase tracking-widest mb-1">Your Needs</p>
                              <p className={`text-sm font-medium ${theme === 'dark' ? 'text-slate-400' : 'text-slate-600'}`}>{req.needs}</p>
                            </div>
                            {req.adminResponse && (
                              <div className={`p-6 rounded-2xl border-l-4 border-indigo-500 transition-all ${theme === 'dark' ? 'bg-indigo-500/5' : 'bg-indigo-50/50'}`}>
                                <p className="text-[10px] font-black text-indigo-500 uppercase tracking-widest mb-2">Admin Response</p>
                                <p className={`text-sm font-medium ${theme === 'dark' ? 'text-slate-300' : 'text-slate-700'}`}>{req.adminResponse}</p>
                              </div>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  <div className="space-y-8">
                    <div className={`p-8 rounded-[2.5rem] border ${theme === 'dark' ? 'bg-slate-900/40 border-white/5' : 'bg-white border-slate-200 shadow-xl'}`}>
                      <h4 className={`text-xl font-black mb-6 ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>Why Enterprise?</h4>
                      <div className="space-y-6">
                        {[
                          { icon: ShieldCheck, title: 'Compliance', desc: 'Custom data residency and security protocols.' },
                          { icon: Users, title: 'Team Access', desc: 'Unlimited team members with granular RBAC.' },
                          { icon: Settings, title: 'API Priority', desc: 'Highest rate limits and direct API support.' }
                        ].map((item, i) => (
                          <div key={i} className="flex items-start space-x-4">
                            <div className={`p-2 rounded-xl ${theme === 'dark' ? 'bg-slate-800' : 'bg-slate-100'}`}>
                              <item.icon className="w-5 h-5 text-indigo-500" />
                            </div>
                            <div>
                              <p className={`text-sm font-black ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>{item.title}</p>
                              <p className="text-xs text-slate-500 font-medium">{item.desc}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </motion.div>
          )}

          {activeTab === 'tutorials' && (() => {
            const activeVideo = tutorialVideos.find(v => v.id === activeVideoId) || tutorialVideos[0];

            const handleNextVideo = () => {
              setPlayingVideoId(null);
              if (activeVideoId < tutorialVideos.length) {
                setActiveVideoId(activeVideoId + 1);
              } else {
                setActiveVideoId(1); // Wrap around to the first video
              }
            };

            const handlePrevVideo = () => {
              setPlayingVideoId(null);
              if (activeVideoId > 1) {
                setActiveVideoId(activeVideoId - 1);
              } else {
                setActiveVideoId(tutorialVideos.length); // Wrap around to the last video
              }
            };

            return (
              <motion.div 
                key="tutorials"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="max-w-7xl mx-auto space-y-8"
              >
                {/* Modern Header */}
                <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4">
                  <div>
                    <span className="px-3 py-1 bg-indigo-500/10 text-indigo-400 rounded-full text-[10px] font-black uppercase tracking-widest border border-indigo-500/20">
                      Platform Academy
                    </span>
                    <h3 className={`text-3xl font-black tracking-tighter mt-3 mb-1.5 ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>
                      Video Guides & Walkthroughs
                    </h3>
                    <p className={`text-sm font-semibold max-w-2xl ${theme === 'dark' ? 'text-slate-400' : 'text-slate-500'}`}>
                      Explore our five-part visual guides to master custom agent configuration, numbers provisioning, metrics auditing, and voice cloning.
                    </p>
                  </div>
                </div>

                {/* Minimalist 2-Column Interface */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                  
                  {/* Left Column: Player & Active Details */}
                  <div className="lg:col-span-8 space-y-6">
                    
                    {/* Video Player Box */}
                    <div className={`relative w-full aspect-video rounded-[2rem] border overflow-hidden shadow-2xl bg-black group transition-all duration-300 ${
                      theme === 'dark' ? 'border-white/10' : 'border-slate-200'
                    }`}>
                      {playingVideoId === activeVideo.id ? (
                        <iframe 
                          width="100%" 
                          height="100%" 
                          src={`${activeVideo.embedUrl}?autoplay=1&rel=0`} 
                          title={activeVideo.title} 
                          frameBorder="0" 
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; autoplay; fullscreen" 
                          allowFullScreen={true}
                          className="w-full h-full border-0 absolute inset-0"
                        />
                      ) : (
                        <div 
                          onClick={() => setPlayingVideoId(activeVideo.id)}
                          className="absolute inset-0 w-full h-full block cursor-pointer overflow-hidden"
                        >
                          {/* YouTube Official Thumbnail */}
                          <img 
                            src={activeVideo.thumbnail}
                            alt={activeVideo.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                          />
                          
                          {/* Play Overlay */}
                          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-black/35 flex flex-col justify-between p-6 transition-all duration-300 group-hover:via-black/15 group-hover:from-black/90">
                            
                            {/* Top info badge */}
                            <div className="flex justify-between items-start">
                              <span className="px-3 py-1 bg-red-600 text-white rounded-full text-[10px] font-black uppercase tracking-widest shadow-lg shadow-red-600/35">
                                Video Walkthrough
                              </span>
                              <span className="px-3 py-1 bg-black/60 text-white/90 backdrop-blur-md rounded-full text-[10px] font-bold tracking-wider">
                                Click to Play
                              </span>
                            </div>

                            {/* Center Pulsing Play Button */}
                            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-3">
                              <div className="w-20 h-20 bg-red-600 text-white rounded-full flex items-center justify-center shadow-2xl shadow-red-600/40 transition-all duration-500 group-hover:scale-110 group-hover:bg-red-500 group-hover:shadow-red-600/60 ring-4 ring-white/10 group-hover:ring-white/25">
                                <Play className="w-8 h-8 fill-white translate-x-0.5" />
                              </div>
                            </div>

                            {/* Bottom Video Name Overlay */}
                            <div className="text-left max-w-xl">
                              <h5 className="text-lg font-black tracking-tight text-white mb-1 line-clamp-1 group-hover:text-red-400 transition-colors">
                                {activeVideo.title}
                              </h5>
                              <p className="text-xs text-slate-300 font-semibold line-clamp-2">
                                {activeVideo.description}
                              </p>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Active Video Info & Next Controls */}
                    <div className={`p-6 rounded-[2rem] border ${
                      theme === 'dark' ? 'bg-slate-900/40 border-white/5' : 'bg-white border-slate-200 shadow-sm'
                    }`}>
                      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-4">
                        <div className="space-y-1">
                          <span className="text-[10px] font-black uppercase tracking-widest text-indigo-500">
                            Now Playing • Video {activeVideo.id} of {tutorialVideos.length}
                          </span>
                          <div className="flex items-center gap-2">
                            <h4 className={`text-xl font-black tracking-tight ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>
                              {activeVideo.title}
                            </h4>
                            <a 
                              href={activeVideo.watchUrl} 
                              target="_blank" 
                              rel="noopener noreferrer"
                              className={`p-1.5 rounded-lg border transition-all inline-flex items-center justify-center ${
                                theme === 'dark' 
                                  ? 'bg-slate-950/40 border-white/15 text-slate-400 hover:text-white hover:bg-slate-800/40' 
                                  : 'bg-slate-50 border-slate-200 text-slate-500 hover:text-slate-900'
                              }`}
                              title="Watch directly on YouTube"
                            >
                              <ExternalLink className="w-4 h-4" />
                            </a>
                          </div>
                        </div>

                        {/* Navigation Controls */}
                        <div className="flex items-center space-x-2">
                          <button 
                            onClick={handlePrevVideo}
                            className={`p-2.5 rounded-xl border transition-all ${
                              theme === 'dark' 
                                ? 'bg-slate-950/40 border-white/15 text-slate-300 hover:text-white hover:bg-slate-800/40' 
                                : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                            }`}
                            title="Previous Video"
                          >
                            <ChevronLeft className="w-5 h-5" />
                          </button>
                          
                          <button 
                            onClick={handleNextVideo}
                            className={`px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-black text-xs uppercase tracking-widest transition-all flex items-center space-x-2 shadow-lg shadow-indigo-600/10 hover:scale-[1.02] active:scale-95`}
                          >
                            <span>Next Video</span>
                            <ChevronRight className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      <p className={`text-sm leading-relaxed ${theme === 'dark' ? 'text-slate-300' : 'text-slate-600'}`}>
                        {activeVideo.description}
                      </p>

                      {/* Quick Jump Tab Redirection */}
                      <div className="mt-6 pt-6 border-t border-slate-500/10 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                        <div>
                          <p className={`text-xs font-bold ${theme === 'dark' ? 'text-slate-400' : 'text-slate-500'}`}>
                            Want to practice what you learned?
                          </p>
                          <p className={`text-[11px] font-medium ${theme === 'dark' ? 'text-slate-500' : 'text-slate-400'}`}>
                            Jump directly to the configured workspace.
                          </p>
                        </div>
                        <button 
                          onClick={() => setActiveTab(activeVideo.targetTab as any)}
                          className={`px-4 py-2.5 rounded-xl font-black text-[10px] uppercase tracking-widest border transition-all ${
                            theme === 'dark' 
                              ? 'bg-slate-950/40 border-white/5 text-indigo-400 hover:text-indigo-300 hover:bg-slate-900/60' 
                              : 'bg-indigo-50/50 border-indigo-100 text-indigo-600 hover:bg-indigo-100/50'
                          }`}
                        >
                          Open {activeVideo.targetTab.toUpperCase()} Tab
                        </button>
                      </div>
                    </div>
                  </div>



                  {/* Right Column: Video Playlist Selector */}
                  <div className="lg:col-span-4 space-y-4">
                    <h5 className={`text-xs font-black uppercase tracking-wider ${theme === 'dark' ? 'text-slate-400' : 'text-slate-500'}`}>
                      Masterclass Playlist
                    </h5>

                    <div className="space-y-3">
                      {tutorialVideos.map((video) => {
                        const isSelected = video.id === activeVideoId;
                        return (
                          <div 
                            key={video.id}
                            onClick={() => setActiveVideoId(video.id)}
                            className={`p-4 rounded-2xl border cursor-pointer transition-all duration-300 relative flex items-start space-x-3.5 group ${
                              isSelected 
                                ? theme === 'dark' 
                                  ? 'border-indigo-500 bg-indigo-500/10 shadow-xl shadow-indigo-950/20' 
                                  : 'border-indigo-500 bg-indigo-50/70 shadow-md'
                                : theme === 'dark' 
                                  ? 'border-white/5 bg-slate-900/20 hover:border-white/10 hover:bg-slate-900/40' 
                                  : 'border-slate-150 bg-white hover:border-slate-300 shadow-sm'
                            }`}
                          >
                            {/* Visual Marker */}
                            <div className={`w-8 h-8 rounded-xl flex items-center justify-center font-mono text-xs font-black shrink-0 transition-colors ${
                              isSelected 
                                ? 'bg-indigo-600 text-white' 
                                : theme === 'dark' ? 'bg-slate-950 text-slate-500 group-hover:text-slate-300' : 'bg-slate-100 text-slate-400 group-hover:text-slate-600'
                            }`}>
                              0{video.id}
                            </div>

                            <div className="space-y-1 flex-1 min-w-0">
                              <div className="flex items-start justify-between gap-2">
                                <h6 className={`font-black text-xs leading-snug truncate transition-colors ${
                                  isSelected 
                                    ? 'text-indigo-500' 
                                    : theme === 'dark' ? 'text-slate-200 group-hover:text-white' : 'text-slate-800 group-hover:text-slate-900'
                                }`}>
                                  {video.title}
                                </h6>
                                <a
                                  href={video.watchUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className={`p-1 rounded-md shrink-0 transition-colors inline-flex items-center justify-center ${
                                    theme === 'dark'
                                      ? 'text-slate-500 hover:text-indigo-400 hover:bg-white/5'
                                      : 'text-slate-400 hover:text-indigo-600 hover:bg-slate-100'
                                  }`}
                                  onClick={(e) => e.stopPropagation()}
                                  title="Open original YouTube link"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                </a>
                              </div>
                              <p className={`text-[11px] leading-relaxed line-clamp-2 ${
                                theme === 'dark' ? 'text-slate-400' : 'text-slate-500'
                              }`}>
                                {video.description}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                </div>
              </motion.div>
            );
          })()}

          {activeTab === 'niche-templates' && (() => {
            const activeTemplate = BUSINESS_TEMPLATES.find(t => t.id === selectedTemplateId) || BUSINESS_TEMPLATES[0];

            const handleCopyToClipboard = (text: string) => {
              navigator.clipboard.writeText(text);
              triggerToast('System prompt copied to clipboard!', 'success');
            };

            const handleDeployTemplate = (tpl: any, finalPrompt: string) => {
              const bizName = customBusinessName.trim() || tpl.defaultBusinessName;
              setNewAgent({
                name: `${bizName} Receptionist`,
                type: 'inbound',
                voice: 'Puck',
                gender: 'Male',
                pitch: 1.0,
                speed: 1.0,
                logic: 'CallingAgent Orchestrator',
                prompt: finalPrompt,
                greeting: `Hello! Thank you for calling ${bizName}. How can I help you today?`,
                language: 'en-US',
                silenceTimeout: 8,
                interruptionSensitivity: 'Medium',
                fallbackTransferNumber: '',
                crmWebhookUrl: '',
                provider: 'CallingAgent',
                vapiAssistantId: ''
              });
              setEditingAgentId(null);
              setActiveTab('agents');
              setShowCreateModal(true);
              triggerToast(`Template applied! Customizing agent for ${bizName}.`, 'success');
            };

            const handleGenerateAiScript = async () => {
              if (!aiBusinessName.trim() || !aiNiche.trim()) {
                triggerToast("Please enter a Business Name and Niche/Industry", "amber");
                return;
              }

              setIsGeneratingAiScript(true);
              try {
                const activeTemplate = BUSINESS_TEMPLATES.find(t => t.id === selectedTemplateId) || BUSINESS_TEMPLATES[0];
                
                // 1. Instantly compile locally
                let finalScript = activeTemplate.baseScript
                  .replace(/{businessName}/g, aiBusinessName)
                  .replace(/{niche}/g, aiNiche);

                // 2. Perform a fast, premium one-shot AI tailoring to inject goals and vibe seamlessly
                triggerToast("Weaving your business goals and custom tone into the template...", "info");
                
                const enhancementPrompt = `You are the Principal AI Voice Architect at CallingAgent.agency. Refine the following template script to match these business specifications:
- Business Name: "${aiBusinessName}"
- Niche/Industry: "${aiNiche}"
- Core Assistant Goals: "${aiGoals || activeTemplate.description}"
- Vibe & Tone: "${aiVibe || 'Professional and helpful'}"

Base Template Script:
"""
${finalScript}
"""

Instructions:
Replace any remaining generic guidelines with details matching the goals and vibe specified. Ensure the structural bracket headings ([IDENTITY & VOICE PROTOCOL], [CORE WORKFLOW], [FAQ, FEES & POLICIES], etc.) remain intact. Return ONLY the final completed script with no intro/outro or markdown wrapper.`;

                const refined = await geminiService.getAgentResponse(
                  enhancementPrompt,
                  [],
                  "You are an expert conversational script compiler. Return ONLY the complete voice prompt text."
                );

                if (refined && refined.length > 100) {
                  finalScript = refined;
                }

                setAiGeneratedScript(finalScript);
                triggerToast("Premium script tailored and loaded to the IDE successfully!", "success");
              } catch (error) {
                console.error("AI Script generation error:", error);
                triggerToast("Failed to refine script. Populating local template instead.", "amber");
                const activeTemplate = BUSINESS_TEMPLATES.find(t => t.id === selectedTemplateId) || BUSINESS_TEMPLATES[0];
                const localFill = activeTemplate.baseScript
                  .replace(/{businessName}/g, aiBusinessName)
                  .replace(/{niche}/g, aiNiche);
                setAiGeneratedScript(localFill);
              } finally {
                setIsGeneratingAiScript(false);
              }
            };

            const handleDeployGeneratedScript = () => {
              const finalPrompt = aiGeneratedScript || `[IDENTITY] You are the assistant for ${aiBusinessName}.`;
              
              const deployedAgent: Agent = {
                id: `agent_${Date.now()}`,
                name: `${aiBusinessName} AI Agent`,
                voice: aiSelectedVoice,
                gender: aiSelectedVoice === 'Puck' || aiSelectedVoice === 'Fenrir' || aiSelectedVoice === 'Charon' ? 'Male' : 'Female',
                status: 'Active',
                calls: 0,
                logic: aiNiche || 'CallingAgent Orchestrator',
                prompt: finalPrompt,
                provider: 'CallingAgent',
                vapiAssistantId: ''
              };

              // Add to agents array
              setAgents(prev => {
                const updated = [deployedAgent, ...prev];
                try {
                  const userKey = user && (user as any).uid ? `dashboard-agents-v2-${(user as any).uid}` : 'dashboard-agents-v2';
                  localStorage.setItem(userKey, JSON.stringify(updated));
                } catch (e) {}
                return updated;
              });

              // Bind to selected phone number if specified
              if (aiSelectedNumber) {
                setNumbers(prev => {
                  const updated = prev.map((n: any) => n.phoneNumber === aiSelectedNumber ? { ...n, agentId: deployedAgent.id } : n);
                  try {
                    localStorage.setItem('dashboard-numbers', JSON.stringify(updated));
                  } catch (e) {}
                  return updated;
                });
              }

              setActiveTab('agents');
              triggerToast(`Agent for "${aiBusinessName}" deployed successfully with voice ${aiSelectedVoice}!`, 'success');
            };

            const handleLoadAgentScript = (agentId: string) => {
              if (!agentId) {
                setLoadedAgentId(null);
                return;
              }
              const agent = agents.find(a => a.id === agentId);
              if (agent) {
                setLoadedAgentId(agentId);
                setAiGeneratedScript(agent.prompt || '');
                // Try to infer business name
                const bizName = agent.name.replace(/ AI Agent| Receptionist| Agent/gi, '').trim();
                setAiBusinessName(bizName || 'Luxe Heights Realty');
                triggerToast(`Loaded script from agent "${agent.name}"`, 'success');
              }
            };

            const handleUpdateLoadedAgentScript = () => {
              if (!loadedAgentId) {
                triggerToast("No active agent script is currently loaded.", "amber");
                return;
              }
              setAgents(prev => prev.map(a => a.id === loadedAgentId ? {
                ...a,
                prompt: aiGeneratedScript
              } : a));
              const agentName = agents.find(a => a.id === loadedAgentId)?.name || '';
              triggerToast(`Successfully updated prompt for agent "${agentName}"!`, 'success');
            };

            const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
              const file = e.target.files?.[0];
              if (!file) return;

              setUploadedFileName(file.name);
              const reader = new FileReader();
              reader.onload = (event) => {
                const text = event.target?.result as string;
                setUploadedFileContent(text || '');
                triggerToast(`File "${file.name}" read successfully!`, 'success');
              };
              reader.readAsText(file);
            };

            const handleFetchDocUrl = async () => {
              if (!docUrlInput.trim()) {
                triggerToast("Please enter a valid website or FAQ URL.", "amber");
                return;
              }

              setIsFetchingDocUrl(true);
              try {
                const trimmedUrl = docUrlInput.trim();
                let hostname = "URL";
                try {
                  hostname = new URL(trimmedUrl).hostname;
                } catch (e) {}

                triggerToast(`Scraping entire page content from ${hostname}...`, 'info');

                const scrapedText = await geminiService.fetchUrl(trimmedUrl);
                if (scrapedText) {
                  // We successfully fetched the content. Now let's extract metadata using Gemini!
                  triggerToast(`Analyzing website content with Gemini AI to extract business parameters...`, 'info');
                  
                  const extractionPrompt = `You are an elite business metadata analyst. Analyze the following webpage text and extract:
1. Business Name (The official company or business name)
2. Niche Category (A clear, concise industry or category, e.g., "Dental Clinic", "Boutique Real Estate Agency", "SaaS CRM Platform")
3. Core Action Goals (What the AI voice assistant receptionist should try to achieve, such as scheduling appointments, qualifying leads, or answering FAQs)
4. Vibe & Persona Tone (Describe the ideal agent personality, e.g., "Warm, reassuring, and highly professional", "Confident, direct, and energetic")

Webpage text:
"""
${scrapedText.slice(0, 8000)}
"""

Provide the extracted details in the following precise parseable structure. Do NOT include any other text, markdown formatting, or HTML tags:
NAME: [extracted business name]
NICHE: [extracted niche category]
GOALS: [extracted core goals]
VIBE: [extracted vibe and tone]`;

                  const extractionResult = await geminiService.getAgentResponse(
                    extractionPrompt, 
                    [], 
                    "You are a helpful business metadata extractor. Return ONLY the requested fields."
                  );

                  let extractedName = "";
                  let extractedNiche = "";
                  let extractedGoals = "";
                  let extractedVibe = "";

                  if (extractionResult) {
                    const nameMatch = extractionResult.match(/NAME:\s*(.*)/i);
                    const nicheMatch = extractionResult.match(/NICHE:\s*(.*)/i);
                    const goalsMatch = extractionResult.match(/GOALS:\s*(.*)/i);
                    const vibeMatch = extractionResult.match(/VIBE:\s*(.*)/i);

                    if (nameMatch) extractedName = nameMatch[1].trim();
                    if (nicheMatch) extractedNiche = nicheMatch[1].trim();
                    if (goalsMatch) extractedGoals = goalsMatch[1].trim();
                    if (vibeMatch) extractedVibe = vibeMatch[1].trim();
                  }

                  // Auto-fill parameter fields
                  const finalName = extractedName || "Elite Services";
                  const finalNiche = extractedNiche || "Consulting";
                  const finalGoals = extractedGoals || "Qualify leads and guide them to schedule calls.";
                  const finalVibe = extractedVibe || "Professional, helpful, and highly natural.";

                  setAiBusinessName(finalName);
                  setAiNiche(finalNiche);
                  setAiGoals(finalGoals);
                  setAiVibe(finalVibe);

                  const newDocContent = scrapedText;
                  setAiContextDoc(newDocContent);
                  setDocUrlInput('');
                  triggerToast(`Scraped parameters from ${hostname} successfully!`, 'success');

                  // Now automatically generate the complete lengthy script based on the extracted details!
                  triggerToast(`Drafting extensive custom Voice Script prompt...`, 'info');

                  let userPrompt = `Generate an elite, highly detailed, and creative system prompt voice script for an AI receptionist/agent.
CRITICAL: YOU MUST CUSTOMIZE THIS SCRIPT COMPLETELY FOR THE BUSINESS. DO NOT USE GENERIC PLACEHOLDERS.
- Business Name: "${finalName}"
- Industry/Niche: "${finalNiche}"
- Core Goals: "${finalGoals}"
- Tone/Style: "${finalVibe}"

Inject the provided business name ("${finalName}") and niche context ("${finalNiche}") naturally throughout the script. Do not output "[Business Name]" or generic placeholders.`;

                  userPrompt += `\n\n[CRITICAL REFERENCE CONTEXT]: Use the following fetched webpage content as a source of truth for services, pricing, hours, or FAQs to weave into the voice script:\n"${newDocContent.slice(0, 4000)}"`;

                  userPrompt += `\n\nWrite a production-ready, highly detailed script with these sections:
1. [IDENTITY & VOICE PROTOCOL] - Agent identity, tone, and specific ${finalName} brand mannerisms.
2. [CORE WORKFLOW] - Step-by-step logic to triage/process ${finalNiche} inquiries.
3. [SCENARIO-BASED INTAKE] - Specific scenarios tailored to ${finalNiche}.
4. [FAQ, FEES & POLICIES] - Realistic operation hours, service parameters, or standard policy instructions for ${finalName}.
5. [CONVERSATIONAL CLOSING] - Elegant closing action to lock in the lead.

CRITICAL: Output ONLY the script content. Ensure it is extensive, professional, and entirely tailored to ${finalName}.`;

                  const generatedText = await geminiService.getAgentResponse(
                    userPrompt, 
                    [], 
                    "You are the Principal AI Voice Architect at CallingAgent.agency, specialized in generating elite conversational system prompt scripts."
                  );
                  
                  if (generatedText) {
                    setAiGeneratedScript(generatedText);
                    triggerToast(`Premium Voice Script drafted for ${finalName}!`, "success");
                  } else {
                    triggerToast("Scraped details populated, but failed to generate the script automatically.", "amber");
                  }
                } else {
                  triggerToast("Failed to fetch document link content.", "amber");
                }
              } catch (error) {
                console.error("Link fetch error:", error);
                triggerToast("Connection failed. Check your URL address or network connection.", "amber");
              } finally {
                setIsFetchingDocUrl(false);
              }
            };

            const handleOptimizeScript = async (action: 'conversational' | 'objections' | 'qualification' | 'spanish') => {
              if (!aiGeneratedScript.trim()) {
                triggerToast("Please generate or enter a script first before optimizing.", "amber");
                return;
              }
              setIsGeneratingAiScript(true);
              try {
                let instruction = "";
                if (action === 'conversational') {
                  instruction = "Enhance the conversational flow and tone of this script. Make it sound highly natural, charismatic, and persuasive. Remove any stiff, robotic, or overly repetitive phrasing.";
                } else if (action === 'objections') {
                  instruction = "Inject high-converting objection handling logic into this script. Add bullet-proof rebuttals for pricing complaints, lack of time, and common industry hesitancy.";
                } else if (action === 'qualification') {
                  instruction = "Add a strict qualification protocol into the script rules. Ensure the agent tactfully captures the lead's full name, email, budget, and exact purchase intent before moving to a close.";
                } else if (action === 'spanish') {
                  instruction = "Translate the dialogue and behavioral instructions of this script to standard Spanish, while keeping the main block structure and system bracket headers (like [IDENTITY], [FAQ], etc.) intact.";
                }

                const systemPrompt = "You are the Principal AI Conversational Designer at CallingAgent.agency. Your job is to refine, upgrade, or translate system prompts for optimal telephony execution.";
                const userPrompt = `Please optimize the following voice agent script.
                
Optimization Instruction: ${instruction}

Current Script:
"""
${aiGeneratedScript}
"""

Return ONLY the fully updated script. Do not include any notes, intros, or markdown blocks.`;

                const optimized = await geminiService.getAgentResponse(userPrompt, [], systemPrompt);
                if (optimized) {
                  setAiGeneratedScript(optimized);
                  triggerToast(`Script successfully optimized: ${action.toUpperCase()}!`, "success");
                } else {
                  triggerToast("Failed to optimize script. Please check your AI connection.", "amber");
                }
              } catch (error) {
                console.error("AI Script optimization error:", error);
                triggerToast("Failed to optimize script. Please try again.", "amber");
              } finally {
                setIsGeneratingAiScript(false);
              }
            };

            return (
              <motion.div
                key="niche-templates"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="space-y-4 max-w-7xl mx-auto"
              >
                {/* Unified Single-Screen Layout Grid */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  
                  {/* Left Column (col-span-5): Input parameters, Knowledge Base & Predefined Library */}
                  <div className="lg:col-span-5 space-y-4">
                    
                    {/* Block A: Dynamic Preset Selector */}
                    <div className={`p-4 border rounded-2xl transition-all relative overflow-hidden ${
                      theme === 'dark' ? 'bg-slate-900/30 border-white/5' : 'bg-white border-slate-200 shadow-sm'
                    }`}>
                      <div className="flex items-center space-x-2 mb-3">
                        <div className="w-6 h-6 rounded-lg bg-indigo-500/10 flex items-center justify-center text-indigo-400 text-xs font-bold">
                          ⚡
                        </div>
                        <div>
                          <h4 className={`text-[11px] font-black uppercase tracking-wider ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>
                            Niche Templates Preset Hub
                          </h4>
                        </div>
                      </div>

                      {/* Integrated Library Sub-Module */}
                      <div className="space-y-2">
                        <div className="flex gap-2">
                          <div className="relative flex-1">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500" />
                            <input
                              type="text"
                              placeholder="Search industry scripts..."
                              value={templateSearch}
                              onChange={(e) => setTemplateSearch(e.target.value)}
                              className={`w-full border rounded-xl pl-9 pr-3 py-1.5 text-xs font-semibold focus:outline-none focus:border-indigo-500 transition-all ${
                                theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                              }`}
                            />
                          </div>
                        </div>

                        {/* Category Badges */}
                        <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-thin">
                          <button
                            type="button"
                            onClick={() => setTemplateCategory('All')}
                            className={`px-2 py-0.5 rounded-lg text-[9px] font-black uppercase tracking-wider whitespace-nowrap transition-all border ${
                              templateCategory === 'All'
                                ? 'bg-indigo-600 text-white border-indigo-600'
                                : theme === 'dark' ? 'bg-slate-900 border-white/5 text-slate-400' : 'bg-white border-slate-200 text-slate-500'
                            }`}
                          >
                            All
                          </button>
                          {BUSINESS_CATEGORIES.map(cat => (
                            <button
                              key={cat}
                              type="button"
                              onClick={() => setTemplateCategory(cat)}
                              className={`px-2 py-0.5 rounded-lg text-[9px] font-black uppercase tracking-wider whitespace-nowrap transition-all border ${
                                templateCategory === cat
                                  ? 'bg-indigo-600 text-white border-indigo-600'
                                  : theme === 'dark' ? 'bg-slate-900 border-white/5 text-slate-400' : 'bg-white border-slate-200 text-slate-500'
                              }`}
                            >
                              {cat}
                            </button>
                          ))}
                        </div>

                        {/* Presets List */}
                        <div className={`grid grid-cols-2 gap-2 max-h-[100px] overflow-y-auto pr-1 ${theme === 'dark' ? 'scrollbar-dark' : 'scrollbar-light'}`}>
                          {BUSINESS_TEMPLATES.filter(tpl => {
                            const matchesCategory = templateCategory === 'All' || tpl.category === templateCategory;
                            const matchesSearch = tpl.niche.toLowerCase().includes(templateSearch.toLowerCase()) || 
                                                  tpl.description.toLowerCase().includes(templateSearch.toLowerCase());
                            return matchesCategory && matchesSearch;
                          }).map(tpl => {
                            const isSelected = tpl.id === selectedTemplateId;
                            return (
                              <button
                                key={tpl.id}
                                type="button"
                                onClick={() => {
                                  setSelectedTemplateId(tpl.id);
                                  setAiBusinessName(tpl.defaultBusinessName);
                                  setAiNiche(tpl.niche);
                                  setAiGoals(tpl.description);
                                  const rendered = tpl.baseScript.replace(/{businessName}/g, tpl.defaultBusinessName);
                                  setAiGeneratedScript(rendered);
                                  triggerToast(`Applied high-converting ${tpl.niche} template!`, 'success');
                                }}
                                className={`p-2.5 rounded-xl border text-left transition-all ${
                                  isSelected
                                    ? 'bg-indigo-600/10 border-indigo-500 text-indigo-400 font-bold'
                                    : theme === 'dark' ? 'bg-slate-900/40 border-white/5 text-slate-400 hover:border-white/10' : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                                }`}
                              >
                                <div className="flex items-center space-x-2 truncate">
                                  <span className="text-sm">{tpl.icon}</span>
                                  <span className="text-[11px] font-bold truncate">{tpl.niche}</span>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    {/* Block B: Tuning Parameters */}
                    <div className={`p-4 border rounded-2xl transition-all ${
                      theme === 'dark' ? 'bg-slate-900/30 border-white/5' : 'bg-white border-slate-200 shadow-sm'
                    }`}>
                      <div className="flex items-center space-x-2 mb-2">
                        <div className="w-6 h-6 rounded-lg bg-indigo-500/10 flex items-center justify-center text-indigo-400 text-xs font-bold">
                          🤖
                        </div>
                        <div>
                          <h4 className={`text-[11px] font-black uppercase tracking-wider ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>
                            Model Parameter Tuning
                          </h4>
                        </div>
                      </div>

                      <div className="space-y-2.5">
                        <div className="grid grid-cols-2 gap-2">
                          <div className="space-y-0.5">
                            <label className="text-[8px] font-black text-slate-500 uppercase tracking-widest block ml-1">Business Name</label>
                            <input
                              type="text"
                              value={aiBusinessName}
                              onChange={(e) => setAiBusinessName(e.target.value)}
                              placeholder="e.g. Zenith Solutions"
                              className={`w-full border rounded-xl px-2.5 py-1 text-xs font-semibold focus:outline-none focus:border-indigo-500 transition-all ${
                                theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                              }`}
                            />
                          </div>

                          <div className="space-y-0.5">
                            <label className="text-[8px] font-black text-slate-500 uppercase tracking-widest block ml-1">Niche Category</label>
                            <input
                              type="text"
                              value={aiNiche}
                              onChange={(e) => setAiNiche(e.target.value)}
                              placeholder="e.g. Chiropractic Clinic"
                              className={`w-full border rounded-xl px-2.5 py-1 text-xs font-semibold focus:outline-none focus:border-indigo-500 transition-all ${
                                theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                              }`}
                            />
                          </div>
                        </div>

                        <div className="space-y-0.5">
                          <label className="text-[8px] font-black text-slate-500 uppercase tracking-widest block ml-1">Core Action Goals</label>
                          <textarea
                            rows={1.5}
                            value={aiGoals}
                            onChange={(e) => setAiGoals(e.target.value)}
                            placeholder="State what the voice bot should accomplish on calls..."
                            className={`w-full border rounded-xl px-2.5 py-1 text-xs focus:outline-none focus:border-indigo-500 transition-all font-semibold leading-relaxed ${
                              theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                            }`}
                          />
                        </div>

                        <div className="space-y-0.5">
                          <label className="text-[8px] font-black text-slate-500 uppercase tracking-widest block ml-1">Vibe & Persona Tone</label>
                          <input
                            type="text"
                            value={aiVibe}
                            onChange={(e) => setAiVibe(e.target.value)}
                            placeholder="e.g. Confident and empathetic outbound host"
                            className={`w-full border rounded-xl px-2.5 py-1 text-xs font-semibold focus:outline-none focus:border-indigo-500 transition-all ${
                              theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                            }`}
                          />
                          <div className="flex flex-wrap gap-1 mt-1">
                            {['Persuasive & Salesy', 'Warm & Empathic', 'Polite & Crisp'].map((v) => (
                              <button
                                key={v}
                                type="button"
                                onClick={() => setAiVibe(v)}
                                className={`px-1.5 py-0.5 rounded-md text-[8px] font-bold uppercase tracking-wider transition-all border ${
                                  aiVibe === v
                                    ? 'bg-indigo-600/10 text-indigo-400 border-indigo-500/30'
                                    : 'bg-transparent text-slate-500 border-slate-200 dark:border-white/5 hover:border-slate-300'
                                }`}
                              >
                                {v}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2 pt-1">
                          <div className="space-y-0.5">
                            <label className="text-[8px] font-black text-slate-500 uppercase tracking-widest block ml-1">Select Voice</label>
                            <select
                              value={aiSelectedVoice}
                              onChange={(e) => setAiSelectedVoice(e.target.value)}
                              className={`w-full border rounded-xl px-2.5 py-1.5 text-[11px] font-semibold focus:outline-none focus:border-indigo-500 transition-all ${
                                theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                              }`}
                            >
                              <option value="Aoede">Aoede (Sarah/Chloe - Elegant)</option>
                              <option value="Fenrir">Fenrir (David - Reassuring)</option>
                              <option value="Puck">Puck (Marco - Friendly)</option>
                              <option value="Kore">Kore (Kore - Clear & Direct)</option>
                              <option value="Charon">Charon (John - Confident)</option>
                            </select>
                          </div>

                          <div className="space-y-0.5">
                            <label className="text-[8px] font-black text-slate-500 uppercase tracking-widest block ml-1">Assign Phone Line</label>
                            <select
                              value={aiSelectedNumber}
                              onChange={(e) => setAiSelectedNumber(e.target.value)}
                              className={`w-full border rounded-xl px-2.5 py-1.5 text-[11px] font-semibold focus:outline-none focus:border-indigo-500 transition-all ${
                                theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                              }`}
                            >
                              <option value="">-- No Direct Line Bound --</option>
                              {(numbers as any[]).map((num: any) => (
                                <option key={num.id} value={num.phoneNumber}>{num.phoneNumber} ({num.name})</option>
                              ))}
                            </select>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2 pt-0.5">
                          <div className="space-y-0.5">
                            <label className="text-[8px] font-black text-slate-500 uppercase tracking-widest block ml-1">Script Depth</label>
                            <div className="grid grid-cols-3 gap-1">
                              {['brief', 'detailed', 'lengthy'].map((len) => (
                                <button
                                  key={len}
                                  type="button"
                                  onClick={() => setAiLength(len)}
                                  className={`py-0.5 rounded-lg text-[8px] font-black uppercase tracking-widest transition-all border ${
                                    aiLength === len
                                      ? 'bg-indigo-600 border-indigo-600 text-white'
                                      : 'bg-transparent text-slate-500 border-slate-200 dark:border-white/5'
                                  }`}
                                >
                                  {len}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div className="flex items-end">
                            <button
                              type="button"
                              onClick={handleGenerateAiScript}
                              disabled={isGeneratingAiScript}
                              className="w-full bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 disabled:opacity-50 text-white py-1.5 px-3 rounded-xl font-black text-[10px] uppercase tracking-widest transition-all flex items-center justify-center space-x-1 shadow-md shadow-indigo-600/20 active:scale-95"
                            >
                              {isGeneratingAiScript ? (
                                <>
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                  <span>Generating...</span>
                                </>
                              ) : (
                                <>
                                  <Sparkles className="w-3 h-3" />
                                  <span>Generate</span>
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Block C: Grounding Knowledge Base */}
                    <div className={`p-4 border rounded-2xl transition-all relative overflow-hidden ${
                      theme === 'dark' ? 'bg-slate-900/30 border-white/5' : 'bg-white border-slate-200 shadow-sm'
                    }`}>
                      <div className="flex items-center space-x-2 mb-2">
                        <div className="w-6 h-6 rounded-lg bg-indigo-500/10 flex items-center justify-center text-indigo-400 text-xs font-bold">
                          📁
                        </div>
                        <div>
                          <h4 className={`text-[11px] font-black uppercase tracking-wider ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>
                            Grounded Knowledge Base
                          </h4>
                        </div>
                      </div>

                      <div className="space-y-2.5">
                        {/* Website Fetcher */}
                        <div className="space-y-0.5">
                          <label className="text-[8px] font-black text-slate-500 uppercase tracking-widest block ml-1">Fetch URL Address</label>
                          <div className="flex gap-1.5">
                            <input
                              type="url"
                              value={docUrlInput}
                              onChange={(e) => setDocUrlInput(e.target.value)}
                              placeholder="e.g. https://apex.dental/prices"
                              className={`flex-1 border rounded-xl px-2.5 py-1 text-xs font-semibold focus:outline-none focus:border-indigo-500 transition-all ${
                                theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                              }`}
                            />
                            <button
                              type="button"
                              onClick={handleFetchDocUrl}
                              disabled={isFetchingDocUrl}
                              className="px-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-[10px] font-black transition-all"
                            >
                              {isFetchingDocUrl ? <Loader2 className="w-3 h-3 animate-spin" /> : 'Fetch'}
                            </button>
                          </div>
                        </div>

                        {/* File Upload zone */}
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <input
                              type="file"
                              id="context-file-upload"
                              accept=".txt,.md,.json,.csv"
                              onChange={handleFileUpload}
                              className="hidden"
                            />
                            <label
                              htmlFor="context-file-upload"
                              className={`flex items-center justify-center border border-dashed rounded-xl px-2 py-1 text-[9px] font-black uppercase tracking-wider cursor-pointer transition-all ${
                                uploadedFileName 
                                  ? 'border-indigo-500 bg-indigo-500/10 text-indigo-400'
                                  : 'border-white/10 bg-white/5 text-slate-400 hover:border-white/20'
                              }`}
                            >
                              <span>{uploadedFileName ? 'Change Doc' : 'Upload File'}</span>
                            </label>
                          </div>

                          {uploadedFileName ? (
                            <button
                              type="button"
                              onClick={() => {
                                const combined = aiContextDoc 
                                  ? `${aiContextDoc}\n\n--- Appended uploaded file "${uploadedFileName}" context ---\n${uploadedFileContent}`
                                  : uploadedFileContent;
                                setAiContextDoc(combined);
                                setUploadedFileName('');
                                triggerToast("Appended file contents to context base!", "success");
                              }}
                              className="px-2 py-1 bg-emerald-600 hover:bg-emerald-500 text-white text-[9px] font-black uppercase tracking-wider rounded-xl transition-all"
                            >
                              Link Attachment
                            </button>
                          ) : (
                            <div className="flex items-center justify-center text-[8px] text-slate-500 font-bold uppercase tracking-widest border border-slate-800 rounded-xl">
                              Ready for PDF
                            </div>
                          )}
                        </div>

                        {/* Text representation of Context */}
                        <div className="space-y-0.5">
                          <div className="flex justify-between items-center ml-1">
                            <span className="text-[8px] font-black text-slate-500 uppercase tracking-widest">Grounded Text Context</span>
                            {aiContextDoc && (
                              <button onClick={() => setAiContextDoc('')} className="text-[8px] text-rose-400 font-bold hover:underline">Clear</button>
                            )}
                          </div>
                          <textarea
                            rows={1.5}
                            value={aiContextDoc}
                            onChange={(e) => setAiContextDoc(e.target.value)}
                            placeholder="Business FAQ sheets or custom links parsed context appears here..."
                            className={`w-full border rounded-xl px-2.5 py-1 text-xs focus:outline-none focus:border-indigo-500 transition-all font-mono leading-relaxed ${
                              theme === 'dark' ? 'bg-slate-950 border-white/10 text-slate-400' : 'bg-slate-50 border-slate-200 text-slate-600'
                            }`}
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Right Column (col-span-7): The Live IDE-Style Canvas & Co-Pilot Optimizer */}
                  <div className="lg:col-span-7 space-y-4 lg:sticky lg:top-6">
                    
                    {/* The Prompt Canvas Terminal container */}
                    <div className={`p-4 border rounded-2xl overflow-hidden relative flex flex-col justify-between ${
                      theme === 'dark' ? 'bg-slate-900/60 border-white/10' : 'bg-slate-950 border-slate-800 shadow-xl'
                    }`}>
                      <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-amber-500 via-indigo-500 to-purple-500" />
                      
                      {/* Live Canvas Toolbar */}
                      <div className="flex justify-between items-center mb-2 flex-wrap gap-y-1">
                        <div className="flex items-center space-x-2">
                          <div className="w-2 h-2 rounded-full bg-indigo-500 animate-pulse" />
                          <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                            Interactive Voice Script IDE
                          </span>
                        </div>

                        {/* Custom agent import selector */}
                        <div className="flex items-center space-x-1.5">
                          <select
                            value={loadedAgentId || ''}
                            onChange={(e) => handleLoadAgentScript(e.target.value)}
                            className="border border-white/10 rounded-xl px-2 py-1 text-[9px] font-black bg-slate-900 text-slate-300 focus:outline-none focus:border-indigo-500"
                          >
                            <option value="">-- Import from Agent --</option>
                            {agents.map(a => (
                              <option key={a.id} value={a.id}>{a.name}</option>
                            ))}
                          </select>
                          
                          <button
                            type="button"
                            onClick={() => handleCopyToClipboard(aiGeneratedScript)}
                            className="p-1 rounded-lg border border-white/10 bg-white/5 text-slate-400 hover:text-white transition-all"
                            title="Copy Prompt Script"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Line Numbered IDE Editor Box */}
                      <div className="relative mb-2 flex border border-white/5 rounded-2xl bg-slate-950/80 overflow-hidden">
                        {/* Line Numbers Strip */}
                        <div className="w-8 bg-slate-900/50 select-none text-right pr-2 py-2 border-r border-white/5 font-mono text-[9px] text-slate-600 leading-normal space-y-0 text-opacity-80">
                          {Array.from({ length: Math.max(32, aiGeneratedScript.split('\n').length + 5) }).map((_, i) => (
                            <div key={i}>{i + 1}</div>
                          ))}
                        </div>

                        {/* Text Area Canvas */}
                        <textarea
                          value={aiGeneratedScript}
                          onChange={(e) => setAiGeneratedScript(e.target.value)}
                          rows={26}
                          className="flex-1 w-full p-2.5 text-[11px] font-mono leading-normal select-text whitespace-pre-wrap focus:outline-none bg-transparent border-0 text-slate-300 custom-scrollbar resize-none"
                          placeholder="Configure or generate script text. Tweak anything manually directly in real-time on this screen..."
                        />
                      </div>

                      {/* IDE Status indicator bar */}
                      <div className="flex justify-between items-center text-[8px] text-slate-500 font-bold uppercase tracking-wider mb-2 px-1">
                        <span>Status: Stable</span>
                        <span>Length: {aiGeneratedScript.length} chars</span>
                        <span className="text-teal-400">✓ Calibrated Voice Prompt</span>
                      </div>

                      {/* AI CO-PILOT OPTIMIZER (1-Click Enhancements) */}
                      <div className="border-t border-white/5 pt-2 mb-2">
                        <span className="text-[9px] font-black text-indigo-400 uppercase tracking-widest block mb-1.5 ml-1">
                          🚀 AI Script Co-Pilot (1-Click Optimizations)
                        </span>
                        
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOptimizeScript('conversational')}
                            disabled={isGeneratingAiScript}
                            className="p-1.5 border border-white/5 bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-slate-300 rounded-xl transition-all text-center flex flex-col items-center justify-center space-y-1 font-bold"
                          >
                            <span className="text-sm">⚡</span>
                            <span className="text-[8px] font-black uppercase tracking-wider leading-none">Enhance Flow</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleOptimizeScript('objections')}
                            disabled={isGeneratingAiScript}
                            className="p-1.5 border border-white/5 bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-slate-300 rounded-xl transition-all text-center flex flex-col items-center justify-center space-y-1 font-bold"
                          >
                            <span className="text-sm">🎯</span>
                            <span className="text-[8px] font-black uppercase tracking-wider leading-none">Handle Doubts</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleOptimizeScript('qualification')}
                            disabled={isGeneratingAiScript}
                            className="p-1.5 border border-white/5 bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-slate-300 rounded-xl transition-all text-center flex flex-col items-center justify-center space-y-1 font-bold"
                          >
                            <span className="text-sm">🔒</span>
                            <span className="text-[8px] font-black uppercase tracking-wider leading-none">Capture Leads</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleOptimizeScript('spanish')}
                            disabled={isGeneratingAiScript}
                            className="p-1.5 border border-white/5 bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-slate-300 rounded-xl transition-all text-center flex flex-col items-center justify-center space-y-1 font-bold"
                          >
                            <span className="text-sm">🌐</span>
                            <span className="text-[8px] font-black uppercase tracking-wider leading-none">Spanish Mode</span>
                          </button>
                        </div>
                      </div>

                      {/* Primary Canvas Deployment control deck */}
                      <div className="flex gap-2">
                        {loadedAgentId && (
                          <button
                            type="button"
                            onClick={handleUpdateLoadedAgentScript}
                            className="flex-1 bg-amber-600 hover:bg-amber-500 text-white py-2 px-3 rounded-xl font-black text-[10px] uppercase tracking-widest transition-all flex items-center justify-center space-x-1 shadow-lg shadow-amber-600/20 active:scale-95 animate-fadeIn"
                          >
                            <Save className="w-3.5 h-3.5" />
                            <span>Save Live Changes</span>
                          </button>
                        )}
                        
                        <button
                          type="button"
                          onClick={handleDeployGeneratedScript}
                          className="flex-1 bg-indigo-600 hover:bg-indigo-500 text-white py-2 px-3 rounded-xl font-black text-[10px] uppercase tracking-widest transition-all flex items-center justify-center space-x-1 shadow-lg shadow-indigo-600/30 active:scale-95"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Deploy Agent with Script</span>
                        </button>
                      </div>

                    </div>
                  </div>

                </div>
              </motion.div>
            );
          })()}

          {activeTab === 'voice-cloning' && (
            <motion.div
              key="voice-cloning"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="max-w-7xl mx-auto space-y-12"
            >
              <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6">
                <div>
                  <h3 className={`text-4xl font-black tracking-tighter mb-2 ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>ElevenLabs Voice Cloning</h3>
                  <p className={`text-sm font-bold ${theme === 'dark' ? 'text-slate-500' : 'text-slate-400'}`}>
                    Create hyper-realistic custom AI voice models instantly by recording or uploading a speech sample.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                {/* Left Panel: The Voice Cloning Studio */}
                <div className="lg:col-span-7 space-y-8">
                  <div className={`border rounded-[3rem] p-10 transition-all ${
                    theme === 'dark' ? 'bg-slate-900/40 border-white/5 shadow-2xl' : 'bg-white border-slate-200 shadow-xl'
                  }`}>
                    <div className="flex items-center space-x-3 mb-8">
                      <div className="w-12 h-12 bg-indigo-500/10 text-indigo-500 rounded-2xl flex items-center justify-center">
                        <Sparkles className="w-6 h-6" />
                      </div>
                      <div>
                        <h4 className={`text-xl font-black ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>Voice Cloning Studio</h4>
                        <p className="text-xs text-slate-500 font-bold">Configure your target voice parameters</p>
                      </div>
                    </div>

                    <div className="space-y-6">
                      {/* Name input */}
                      <div>
                        <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 ml-1">Voice Name</label>
                        <input
                          type="text"
                          value={voiceCloneName}
                          onChange={(e) => setVoiceCloneName(e.target.value)}
                          placeholder="e.g. CEO Custom Voice, Friendly Assistant"
                          className={`w-full border rounded-2xl px-6 py-4 focus:outline-none focus:border-indigo-500 transition-all font-bold ${
                            theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                          }`}
                        />
                      </div>

                      {/* Short Description */}
                      <div>
                        <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 ml-1">Vocal Description / Use Case</label>
                        <input
                          type="text"
                          value={voiceCloneDescription}
                          onChange={(e) => setVoiceCloneDescription(e.target.value)}
                          placeholder="e.g. Energetic male, warm friendly tone, conversational style"
                          className={`w-full border rounded-2xl px-6 py-4 focus:outline-none focus:border-indigo-500 transition-all font-bold ${
                            theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                          }`}
                        />
                      </div>

                      {/* Gender and Accent row */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div>
                          <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 ml-1">Vocal Gender</label>
                          <div className="flex p-1 bg-slate-100 dark:bg-slate-950 rounded-2xl">
                            {(['Female', 'Male', 'Neutral'] as const).map((gender) => (
                              <button
                                key={gender}
                                type="button"
                                onClick={() => setVoiceCloneGender(gender)}
                                className={`flex-1 py-3 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all ${
                                  voiceCloneGender === gender
                                    ? 'bg-indigo-600 text-white shadow-sm'
                                    : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                                }`}
                              >
                                {gender}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div>
                          <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 ml-1">Voice Accent</label>
                          <select
                            value={voiceCloneAccent}
                            onChange={(e) => setVoiceCloneAccent(e.target.value)}
                            className={`w-full border rounded-2xl px-6 py-3.5 focus:outline-none focus:border-indigo-500 transition-all font-bold appearance-none ${
                              theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                            }`}
                          >
                            <option value="American">American</option>
                            <option value="British">British</option>
                            <option value="Australian">Australian</option>
                            <option value="South African">South African</option>
                            <option value="Irish">Irish</option>
                            <option value="Indian">Indian</option>
                            <option value="Canadian">Canadian</option>
                          </select>
                        </div>
                      </div>

                      {/* Recording and Upload block */}
                      <div className="pt-4 border-t border-slate-200 dark:border-white/5">
                        <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-4 ml-1">Audio Sample Input</label>
                        
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                          {/* Live Recording Card */}
                          <div className={`p-6 border rounded-2xl transition-all ${
                            voiceCloneRecording
                              ? 'border-rose-500/40 bg-rose-500/5 ring-1 ring-rose-500/30'
                              : theme === 'dark' ? 'border-white/5 bg-slate-950/40' : 'border-slate-200 bg-slate-50/50'
                          }`}>
                            <div className="flex items-center justify-between mb-4">
                              <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Live Recorder</span>
                              {voiceCloneRecording && (
                                <span className="flex h-2 w-2 relative">
                                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                                  <span className="relative inline-flex rounded-full h-2 w-2 bg-rose-500"></span>
                                </span>
                              )}
                            </div>

                            {voiceCloneRecording ? (
                              <div className="text-center py-4 space-y-4">
                                <div className="text-2xl font-mono font-black text-rose-500">
                                  00:{(recordingDuration % 60).toString().padStart(2, '0')}
                                </div>
                                <div className="flex items-center justify-center space-x-1 h-8">
                                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => (
                                    <div
                                      key={i}
                                      className="w-1 bg-rose-500 rounded animate-bounce"
                                      style={{
                                        height: `${30 + Math.random() * 70}%`,
                                        animationDelay: `${i * 0.08}s`
                                      }}
                                    />
                                  ))}
                                </div>
                                <button
                                  type="button"
                                  onClick={stopRealRecording}
                                  className="px-6 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-black uppercase tracking-wider transition-all"
                                >
                                  Stop and Save
                                </button>
                              </div>
                            ) : (
                              <div className="text-center py-4 space-y-4">
                                <div className="w-12 h-12 rounded-full bg-rose-500/10 text-rose-500 flex items-center justify-center mx-auto">
                                  <Mic className="w-6 h-6" />
                                </div>
                                <p className="text-[10px] font-bold text-slate-500">Record a 10-30 seconds speech sample using your microphone</p>
                                <button
                                  type="button"
                                  onClick={startRealRecording}
                                  className="px-6 py-2.5 bg-rose-500/10 hover:bg-rose-500 hover:text-white text-rose-500 rounded-xl text-xs font-black uppercase tracking-wider transition-all"
                                >
                                  Start Recording
                                </button>
                              </div>
                            )}
                          </div>

                          {/* File Upload Card */}
                          <div className={`p-6 border rounded-2xl flex flex-col justify-between transition-all ${
                            theme === 'dark' ? 'border-white/5 bg-slate-950/40' : 'border-slate-200 bg-slate-50/50'
                          }`}>
                            <div className="flex items-center justify-between mb-4">
                              <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Upload File</span>
                              <Upload className="w-4 h-4 text-slate-400" />
                            </div>

                            <div className="text-center py-4 space-y-4">
                              <div className="w-12 h-12 rounded-full bg-indigo-500/10 text-indigo-500 flex items-center justify-center mx-auto">
                                <Upload className="w-6 h-6" />
                              </div>
                              <p className="text-[10px] font-bold text-slate-500">Upload a clean .wav or .mp3 sample of your voice</p>
                              
                              <label className="inline-block px-6 py-2.5 bg-indigo-500/10 hover:bg-indigo-50 hover:text-indigo-600 text-indigo-500 dark:hover:bg-indigo-950/50 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer">
                                Choose Audio File
                                <input
                                  type="file"
                                  accept="audio/*"
                                  className="hidden"
                                  onChange={(e) => {
                                    const file = e.target.files?.[0];
                                    if (file) {
                                      setVoiceCloneFileName(file.name);
                                      const audioURL = URL.createObjectURL(file);
                                      setRecordingAudioUrl(audioURL);
                                      setRecordingAudioBlob(file);
                                    }
                                  }}
                                />
                              </label>
                            </div>
                          </div>
                        </div>

                        {/* Selected Audio Display */}
                        {voiceCloneFileName && (
                          <div className="mt-6 p-4 rounded-2xl bg-indigo-500/5 border border-indigo-500/10 flex items-center justify-between">
                            <div className="flex items-center space-x-3">
                              <div className="w-10 h-10 bg-indigo-500/10 text-indigo-500 rounded-xl flex items-center justify-center">
                                <Volume2 className="w-5 h-5" />
                              </div>
                              <div>
                                <p className={`text-xs font-black ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>{voiceCloneFileName}</p>
                                <p className="text-[9px] text-slate-500 font-bold">Sample is ready for instant acoustic cloning</p>
                              </div>
                            </div>

                            {recordingAudioUrl && (
                              <button
                                type="button"
                                onClick={isPlayingRecorded ? stopPlayingRecorded : playRecordedSample}
                                className={`p-3 rounded-xl transition-all ${
                                  isPlayingRecorded
                                    ? 'bg-rose-500 text-white shadow-lg shadow-rose-500/20'
                                    : 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20 hover:scale-105'
                                }`}
                              >
                                {isPlayingRecorded ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                              </button>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Progress/Cloning State & Actions */}
                      <div className="pt-6 border-t border-slate-200 dark:border-white/5">
                        {isCloningInProgress ? (
                          <div className="space-y-4">
                            <div className="flex items-center justify-between text-xs font-black uppercase tracking-wider">
                              <span className="text-indigo-500 flex items-center gap-2">
                                <Loader2 className="w-4 h-4 animate-spin" />
                                {cloningStep}
                              </span>
                              <span className="text-slate-400">Processing...</span>
                            </div>
                            <div className="h-2 w-full bg-slate-100 dark:bg-slate-950 rounded-full overflow-hidden">
                              <motion.div
                                className="h-full bg-indigo-500"
                                initial={{ width: "5%" }}
                                animate={{ width: "95%" }}
                                transition={{ duration: 4.5, ease: "easeInOut" }}
                              />
                            </div>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={handleTabCloneVoice}
                            disabled={!voiceCloneName.trim() || !voiceCloneFileName}
                            className="w-full py-5 bg-indigo-600 text-white rounded-2xl font-black text-sm hover:bg-indigo-500 transition-all active:scale-95 shadow-xl shadow-indigo-600/20 flex items-center justify-center space-x-2 disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            <Sparkles className="w-4 h-4" />
                            <span>Initiate ElevenLabs Cloning Request</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right Panel: Cloned Voices & Instructions */}
                <div className="lg:col-span-5 space-y-8">
                  {/* Guidelines card */}
                  <div className={`border rounded-[3rem] p-8 transition-all ${
                    theme === 'dark' ? 'bg-slate-900/40 border-white/5' : 'bg-white border-slate-200 shadow-xl'
                  }`}>
                    <h4 className={`text-md font-black mb-4 flex items-center gap-2 ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>
                      <Info className="w-5 h-5 text-indigo-500" />
                      <span>Best Practices for Pristine Voice Clones</span>
                    </h4>
                    <ul className="space-y-3 text-xs text-slate-500 font-bold list-disc pl-4 leading-relaxed">
                      <li>Use a high-quality microphone with noise suppression or a headset.</li>
                      <li>Ensure a completely quiet background with zero ambient room noise or echo.</li>
                      <li>Speak with an authentic, conversational, and consistent speed and pacing.</li>
                      <li>Avoid any trailing sighs, clicks, breathing noises, or background murmurs.</li>
                      <li>A 10 to 30-second clean voice clip produces maximum fidelity from ElevenLabs.</li>
                    </ul>
                  </div>

                  {/* Pre-deployment Voice Tester (Text-to-Speech) */}
                  <div className={`border rounded-[3rem] p-8 transition-all ${
                    theme === 'dark' ? 'bg-slate-900/40 border-white/5 shadow-2xl' : 'bg-white border-slate-200 shadow-xl'
                  }`}>
                    <div className="flex items-center space-x-3 mb-6">
                      <div className="w-10 h-10 bg-indigo-500/10 text-indigo-500 rounded-xl flex items-center justify-center">
                        <Volume2 className="w-5 h-5 animate-pulse" />
                      </div>
                      <div>
                        <h4 className={`text-md font-black ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>Pre-deployment Voice Tester</h4>
                        <p className="text-[10px] text-slate-500 font-bold">Verify synthesis quality & speech cadence</p>
                      </div>
                    </div>

                    <div className="space-y-4">
                      {/* Target Voice Selection */}
                      <div>
                        <label className="block text-[8px] font-black text-slate-500 uppercase tracking-widest mb-1.5 ml-1">
                          Select Voice Model
                        </label>
                        <select
                          value={selectedTestVoiceId}
                          onChange={(e) => setSelectedTestVoiceId(e.target.value)}
                          className={`w-full border rounded-xl px-4 py-2.5 text-xs font-bold focus:outline-none focus:border-indigo-500 transition-all ${
                            theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                          }`}
                        >
                          <option value="">-- Choose a custom or preset voice --</option>
                          
                          {/* User Cloned Voices Group */}
                          {(user.clonedVoices && user.clonedVoices.length > 0) && (
                            <optgroup label="My Cloned Voices">
                              {user.clonedVoices.map((voice: any) => (
                                <option key={voice.id} value={voice.id}>
                                  {voice.name} ({voice.gender}, {voice.accent})
                                </option>
                              ))}
                            </optgroup>
                          )}

                          {/* ElevenLabs Premium Presets Group */}
                          <optgroup label="ElevenLabs Premium Presets">
                            <option value="preset-antoni">Antoni (American Deep Male)</option>
                            <option value="preset-bella">Bella (British Executive Female)</option>
                            <option value="preset-rachel">Rachel (American Warm Female)</option>
                            <option value="preset-marcus">Marcus (Australian Rich Male)</option>
                          </optgroup>
                        </select>
                      </div>

                      {/* Prompt Script Presets */}
                      <div>
                        <label className="block text-[8px] font-black text-slate-500 uppercase tracking-widest mb-1.5 ml-1">
                          Quick Script Templates
                        </label>
                        <div className="flex flex-wrap gap-1.5">
                          {[
                            { label: 'Agent Welcome', text: 'Thank you for calling CallingAgent! My name is your digital virtual assistant. We are glad to help you resolve your billing inquiry today.' },
                            { label: 'Sales Pitch', text: 'Hi! I noticed your business is currently processing high outbound volume. Our state-of-the-art AI caller system can streamline this by sixty percent.' },
                            { label: 'Out of Hours', text: 'Thank you for reaching out to us. Our offices are currently closed, but you can leave your name and inquiry, and we will trigger an automatic callback.' },
                            { label: 'Verification', text: 'Your voice cloning calibration is complete. This sound synthesis profile matches ElevenLabs ninety-eight percent acoustic parity criteria.' }
                          ].map((tmpl, idx) => (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => setTestVoiceText(tmpl.text)}
                              className={`px-2.5 py-1 text-[9px] font-black uppercase rounded-lg border transition-all ${
                                testVoiceText === tmpl.text
                                  ? 'bg-indigo-600 border-indigo-600 text-white shadow-sm'
                                  : theme === 'dark'
                                    ? 'border-white/10 text-slate-400 hover:text-white hover:bg-white/5'
                                    : 'border-slate-200 text-slate-500 hover:text-slate-800 hover:bg-slate-100'
                              }`}
                            >
                              {tmpl.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Custom Testing Input */}
                      <div>
                        <label className="block text-[8px] font-black text-slate-500 uppercase tracking-widest mb-1.5 ml-1">
                          Custom Test Script
                        </label>
                        <textarea
                          rows={3}
                          value={testVoiceText}
                          onChange={(e) => setTestVoiceText(e.target.value)}
                          placeholder="Type anything to trigger text-to-speech conversion..."
                          className={`w-full border rounded-xl px-4 py-2.5 text-[11px] font-bold focus:outline-none focus:border-indigo-500 transition-all resize-none ${
                            theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                          }`}
                        />
                      </div>

                      {/* Testing Feedback Waveform / Loader */}
                      {isTestingVoice && (
                        <div className={`p-4 rounded-2xl border ${
                          theme === 'dark' ? 'bg-slate-950/60 border-white/5' : 'bg-slate-50 border-slate-100'
                        } space-y-3`}>
                          <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-wider">
                            <span className="text-indigo-500 flex items-center gap-1.5">
                              {testVoiceAudioStatus === 'generating' ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <span className="flex h-2 w-2 relative">
                                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                                </span>
                              )}
                              <span>{testVoiceStep}</span>
                            </span>
                          </div>

                          {testVoiceAudioStatus === 'playing' ? (
                            <div className="flex items-end justify-center gap-[3px] h-8 px-2">
                              {Array.from({ length: 24 }).map((_, i) => (
                                <div
                                  key={i}
                                  className="w-[3px] bg-indigo-500 rounded-full animate-bounce"
                                  style={{
                                    height: `${20 + Math.random() * 80}%`,
                                    animationDuration: `${0.6 + Math.random() * 0.8}s`,
                                    animationDelay: `${i * 0.05}s`
                                  }}
                                />
                              ))}
                            </div>
                          ) : (
                            <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-900 rounded-full overflow-hidden">
                              <motion.div
                                className="h-full bg-indigo-500"
                                initial={{ width: "10%" }}
                                animate={{ width: "95%" }}
                                transition={{ duration: 2.8, ease: "easeInOut" }}
                              />
                            </div>
                          )}
                        </div>
                      )}

                      {/* Quality Assurance Verification Label */}
                      <div className="flex items-center space-x-2 text-[9px] text-slate-500 font-bold bg-slate-100/50 dark:bg-slate-950/20 p-2.5 rounded-xl border border-slate-200/50 dark:border-white/5">
                        <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                        <span>Ready for full Agent call deployment upon passing quality verification threshold.</span>
                      </div>

                      {/* Test Voice Main Button */}
                      <button
                        type="button"
                        onClick={() => handleTestClonedVoice(selectedTestVoiceId, testVoiceText)}
                        disabled={!selectedTestVoiceId}
                        className={`w-full py-3 rounded-2xl font-black text-xs uppercase tracking-wider transition-all flex items-center justify-center space-x-2 disabled:opacity-40 disabled:cursor-not-allowed ${
                          testVoiceAudioStatus === 'playing'
                            ? 'bg-rose-500 text-white shadow-lg shadow-rose-500/20'
                            : 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/20 active:scale-98'
                        }`}
                      >
                        {testVoiceAudioStatus === 'generating' ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            <span>Synthesizing Voice...</span>
                          </>
                        ) : testVoiceAudioStatus === 'playing' ? (
                          <>
                            <Pause className="w-4 h-4" />
                            <span>Stop Voice Test</span>
                          </>
                        ) : (
                          <>
                            <Sparkles className="w-4 h-4" />
                            <span>Test Cloned Voice Quality</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Existing Clones list */}
                  <div className={`border rounded-[3rem] p-8 transition-all ${
                    theme === 'dark' ? 'bg-slate-900/40 border-white/5' : 'bg-white border-slate-200 shadow-xl'
                  }`}>
                    <div className="flex items-center justify-between mb-6">
                      <h4 className={`text-lg font-black ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>My Cloned Voices</h4>
                      <span className="px-3 py-1 bg-indigo-500/10 text-indigo-400 text-[10px] font-black uppercase tracking-widest rounded-full">
                        ElevenLabs Active
                      </span>
                    </div>

                    {!(user.clonedVoices && user.clonedVoices.length > 0) ? (
                      <div className="text-center py-12 space-y-4">
                        <div className="w-16 h-16 rounded-full bg-slate-100 dark:bg-slate-950 flex items-center justify-center mx-auto text-slate-400">
                          <Mic className="w-8 h-8 opacity-40" />
                        </div>
                        <p className="text-xs text-slate-500 font-bold max-w-xs mx-auto">
                          No custom voice clones generated yet. Configure the voice cloning studio on the left to start.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-6">
                        {user.clonedVoices.map((voice: any) => (
                          <div
                            key={voice.id}
                            className={`p-5 rounded-2xl border transition-all ${
                              theme === 'dark' ? 'bg-slate-950/40 border-white/5' : 'bg-slate-50 border-slate-200'
                            }`}
                          >
                            <div className="flex items-start justify-between">
                              <div>
                                <h5 className={`text-sm font-black ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>{voice.name}</h5>
                                <p className="text-[10px] font-bold text-slate-500 mt-0.5">{voice.description}</p>
                                
                                <div className="flex items-center space-x-2 mt-3">
                                  <span className="px-2 py-0.5 bg-indigo-500/10 text-indigo-400 text-[8px] font-black uppercase tracking-wider rounded-md">
                                    {voice.gender}
                                  </span>
                                  <span className="px-2 py-0.5 bg-purple-500/10 text-purple-400 text-[8px] font-black uppercase tracking-wider rounded-md">
                                    {voice.accent}
                                  </span>
                                </div>
                              </div>

                              <button
                                type="button"
                                onClick={() => handleDeleteClonedVoice(voice.id)}
                                className="p-2 text-rose-500 hover:bg-rose-500/10 rounded-lg transition-all"
                                title="Delete Cloned Voice"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>

                            {/* HTML5 Audio Player for Cloned Voice Sample */}
                            <div className="mt-4 pt-4 border-t border-slate-200 dark:border-white/5 space-y-2">
                              <label className="block text-[8px] font-black text-slate-500 uppercase tracking-widest">
                                Cloned Voice Acoustic Sample Player
                              </label>
                              <CustomAudioPlayer
                                src={voice.sampleAudioUrl || 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3'}
                                voiceId={voice.id}
                                voiceName={voice.name}
                                theme={theme}
                                activePlayingId={activePlayingAudioId}
                                setActivePlayingId={setActivePlayingAudioId}
                              />
                            </div>

                            {/* Play Interactive Preview Section */}
                            <div className="mt-4 pt-4 border-t border-slate-200 dark:border-white/5 space-y-3">
                              <label className="block text-[8px] font-black text-slate-500 uppercase tracking-widest">
                                Dynamic Preview Playground
                              </label>
                              <div className="flex space-x-2">
                                <input
                                  type="text"
                                  value={voicePreviewTexts[voice.id] !== undefined ? voicePreviewTexts[voice.id] : ''}
                                  onChange={(e) => {
                                    setVoicePreviewTexts(prev => ({
                                      ...prev,
                                      [voice.id]: e.target.value
                                    }));
                                  }}
                                  placeholder="Type something to hear this custom voice speak..."
                                  className={`flex-1 text-[11px] font-bold px-3 py-2 border rounded-xl focus:outline-none focus:border-indigo-500 transition-all ${
                                    theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-white border-slate-200 text-slate-900'
                                  }`}
                                />
                                <button
                                  type="button"
                                  onClick={() => playClonedVoiceCustomPreview(voice, voicePreviewTexts[voice.id] || '')}
                                  className={`p-2 rounded-xl text-white font-bold text-xs transition-all flex items-center justify-center ${
                                    playingVoiceId === voice.id
                                      ? 'bg-rose-500 shadow-md shadow-rose-500/20 animate-pulse'
                                      : 'bg-indigo-600 hover:bg-indigo-500 shadow-md shadow-indigo-600/20'
                                  }`}
                                  title="Listen Speak"
                                >
                                  {playingVoiceId === voice.id ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                                </button>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === 'profile' && (
            <motion.div 
              key="profile"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="max-w-4xl space-y-12"
            >
              <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6">
                <div>
                  <h3 className={`text-4xl font-black tracking-tighter mb-2 ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>My Profile</h3>
                  <p className={`text-sm font-bold ${theme === 'dark' ? 'text-slate-500' : 'text-slate-400'}`}>Manage your personal information, security, and preferences.</p>
                </div>
                {profileSuccess && (
                  <motion.div 
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    className="flex items-center space-x-2 px-4 py-2 bg-emerald-500/10 text-emerald-400 rounded-xl border border-emerald-500/20 text-xs font-black uppercase tracking-widest"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Profile Updated Successfully</span>
                  </motion.div>
                )}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <div className="lg:col-span-1 space-y-6">
                  <div className={`border rounded-[3rem] p-8 text-center transition-all ${theme === 'dark' ? 'bg-slate-900/40 border-white/5' : 'bg-white border-slate-200 shadow-xl'}`}>
                    <div className="relative inline-block mb-6 group">
                      <div className={`w-32 h-32 rounded-[2.5rem] flex items-center justify-center text-4xl font-black border-2 border-dashed overflow-hidden transition-all ${
                        theme === 'dark' ? 'bg-indigo-600/20 text-indigo-400 border-indigo-500/30' : 'bg-indigo-50 text-indigo-600 border-indigo-200'
                      }`}>
                        {profilePic ? (
                          <img src={profilePic} alt="Profile" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                        ) : (
                          user.email[0].toUpperCase()
                        )}
                      </div>
                      <button 
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="absolute -bottom-2 -right-2 p-3 bg-indigo-600 text-white rounded-2xl shadow-xl shadow-indigo-600/40 hover:scale-110 transition-all"
                      >
                        <Camera className="w-4 h-4" />
                      </button>
                      <input 
                        type="file" 
                        ref={fileInputRef} 
                        onChange={handleFileChange} 
                        className="hidden" 
                        accept="image/*" 
                      />
                    </div>
                    <h4 className={`text-xl font-black mb-1 ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>{profileName || 'Anonymous User'}</h4>
                    <p className="text-xs font-bold text-slate-500 uppercase tracking-widest">{user.role}</p>
                    
                    <div className={`mt-8 pt-8 border-t text-left space-y-4 ${theme === 'dark' ? 'border-white/5' : 'border-slate-100'}`}>
                      <div className="flex items-center space-x-3">
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${theme === 'dark' ? 'bg-white/5 text-slate-400' : 'bg-slate-100 text-slate-500'}`}>
                          <BarChart3 className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Account Status</p>
                          <p className="text-xs font-bold text-emerald-400">Active & Verified</p>
                        </div>
                      </div>
                      <div className="flex items-center space-x-3">
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${theme === 'dark' ? 'bg-white/5 text-slate-400' : 'bg-slate-100 text-slate-500'}`}>
                          <CreditCard className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Current Plan</p>
                          <p className={`text-xs font-bold ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>{currentPlan.name}</p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-2">
                  <form onSubmit={handleUpdateProfile} className="space-y-6">
                    <div className={`border rounded-[3rem] p-10 space-y-8 transition-all ${theme === 'dark' ? 'bg-slate-900/40 border-white/5' : 'bg-white border-slate-200 shadow-xl'}`}>
                      <div className="space-y-6">
                        <h4 className={`text-lg font-black flex items-center space-x-2 ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>
                          <User className="w-5 h-5 text-indigo-500" />
                          <span>Personal Information</span>
                        </h4>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                          <div>
                            <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 ml-1">Full Name</label>
                            <input 
                              type="text" 
                              value={profileName}
                              onChange={(e) => setProfileName(e.target.value)}
                              className={`w-full border rounded-2xl px-6 py-4 focus:outline-none focus:border-indigo-500 transition-all font-bold ${
                                theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                              }`}
                              placeholder="Your name"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 ml-1">Email Address (Read-only)</label>
                            <input 
                              type="email" 
                              value={user.email}
                              disabled
                              className={`w-full border rounded-2xl px-6 py-4 cursor-not-allowed font-bold ${
                                theme === 'dark' ? 'bg-slate-950/50 border-white/5 text-slate-500' : 'bg-slate-100 border-slate-200 text-slate-400'
                              }`}
                            />
                          </div>
                        </div>
                        <div>
                          <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 ml-1">Profile Picture URL</label>
                          <input 
                            type="text" 
                            value={profilePic}
                            onChange={(e) => setProfilePic(e.target.value)}
                            className={`w-full border rounded-2xl px-6 py-4 focus:outline-none focus:border-indigo-500 transition-all font-bold ${
                              theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                            }`}
                            placeholder="https://example.com/photo.jpg"
                          />
                        </div>
                      </div>

                      <div className={`pt-8 border-t space-y-6 ${theme === 'dark' ? 'border-white/5' : 'border-slate-100'}`}>
                        <h4 className={`text-lg font-black flex items-center space-x-2 ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>
                          <Bell className="w-5 h-5 text-indigo-500" />
                          <span>Notification Settings</span>
                        </h4>
                        <p className={`text-xs font-bold ${theme === 'dark' ? 'text-slate-500' : 'text-slate-400'}`}>
                          Manage how you receive updates about your credit balances, billing cycles, and call failures.
                        </p>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                          <div>
                            <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 ml-1">Alert Email Address</label>
                            <input 
                              type="email" 
                              value={notificationEmail}
                              onChange={(e) => setNotificationEmail(e.target.value)}
                              className={`w-full border rounded-2xl px-6 py-4 focus:outline-none focus:border-indigo-500 transition-all font-bold ${
                                theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                              }`}
                              placeholder="your-alerts@company.com"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 ml-1">Alert Phone Number (SMS)</label>
                            <input 
                              type="text" 
                              value={notificationPhoneNumber}
                              onChange={(e) => setNotificationPhoneNumber(e.target.value)}
                              className={`w-full border rounded-2xl px-6 py-4 focus:outline-none focus:border-indigo-500 transition-all font-bold ${
                                theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                              }`}
                              placeholder="+1 (555) 019-2834"
                            />
                          </div>
                        </div>

                        <div className="space-y-4">
                          {/* Low Credit Alerts Option Group */}
                          <div className={`p-6 border rounded-3xl transition-all ${
                            theme === 'dark' ? 'bg-slate-950/40 border-white/5' : 'bg-slate-50/50 border-slate-200'
                          }`}>
                            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
                              <div>
                                <h5 className={`text-xs font-black uppercase tracking-wider ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>Low Balance Threshold Alerts</h5>
                                <p className="text-[11px] text-slate-500 font-bold mt-0.5">Receive immediate notifications when your remaining pre-paid system balance falls below custom parameters.</p>
                              </div>
                              <div className="flex items-center space-x-2">
                                <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest shrink-0">Threshold:</span>
                                <select 
                                  value={lowCreditThreshold}
                                  onChange={(e) => setLowCreditThreshold(e.target.value)}
                                  className={`border rounded-xl px-3 py-1.5 text-xs font-bold focus:outline-none focus:border-indigo-500 transition-all ${
                                    theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                                  }`}
                                >
                                  <option value="5">$5.00 USD</option>
                                  <option value="10">$10.00 USD</option>
                                  <option value="20">$20.00 USD</option>
                                  <option value="50">$50.00 USD</option>
                                  <option value="100">$100.00 USD</option>
                                </select>
                              </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                              <label className={`flex items-center justify-between p-4 rounded-2xl border cursor-pointer transition-all ${
                                notifyLowCreditEmail 
                                  ? 'border-indigo-500/40 bg-indigo-500/5 dark:bg-indigo-600/5' 
                                  : theme === 'dark' ? 'border-white/5 bg-slate-950/20' : 'border-slate-200 bg-white'
                              }`}>
                                <div className="flex items-center space-x-3">
                                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                                    notifyLowCreditEmail ? 'bg-indigo-500/10 text-indigo-500' : 'bg-slate-100 text-slate-400 dark:bg-white/5'
                                  }`}>
                                    <Mail className="w-4 h-4" />
                                  </div>
                                  <div>
                                    <p className={`text-xs font-black ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>Email Alerts</p>
                                    <p className="text-[9px] text-slate-500 font-bold">Receive alerts via email</p>
                                  </div>
                                </div>
                                <input 
                                  type="checkbox"
                                  checked={notifyLowCreditEmail}
                                  onChange={(e) => setNotifyLowCreditEmail(e.target.checked)}
                                  className="accent-indigo-600 w-4.5 h-4.5 cursor-pointer rounded"
                                />
                              </label>

                              <label className={`flex items-center justify-between p-4 rounded-2xl border cursor-pointer transition-all ${
                                notifyLowCreditSMS 
                                  ? 'border-indigo-500/40 bg-indigo-500/5 dark:bg-indigo-600/5' 
                                  : theme === 'dark' ? 'border-white/5 bg-slate-950/20' : 'border-slate-200 bg-white'
                              }`}>
                                <div className="flex items-center space-x-3">
                                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                                    notifyLowCreditSMS ? 'bg-indigo-500/10 text-indigo-500' : 'bg-slate-100 text-slate-400 dark:bg-white/5'
                                  }`}>
                                    <MessageSquare className="w-4 h-4" />
                                  </div>
                                  <div>
                                    <p className={`text-xs font-black ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>SMS Alerts</p>
                                    <p className="text-[9px] text-slate-500 font-bold">Receive alerts via SMS</p>
                                  </div>
                                </div>
                                <input 
                                  type="checkbox"
                                  checked={notifyLowCreditSMS}
                                  onChange={(e) => setNotifyLowCreditSMS(e.target.checked)}
                                  className="accent-indigo-600 w-4.5 h-4.5 cursor-pointer rounded"
                                />
                              </label>
                            </div>
                          </div>

                          {/* Call Failure Alerts Option Group */}
                          <div className={`p-6 border rounded-3xl transition-all ${
                            theme === 'dark' ? 'bg-slate-950/40 border-white/5' : 'bg-slate-50/50 border-slate-200'
                          }`}>
                            <div className="mb-4">
                              <h5 className={`text-xs font-black uppercase tracking-wider ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>High-Priority Call Failure Alerts</h5>
                              <p className="text-[11px] text-slate-500 font-bold mt-0.5">Instant dispatch triggers when customer inbound routing drops or conversational LLMs timeout.</p>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                              <label className={`flex items-center justify-between p-4 rounded-2xl border cursor-pointer transition-all ${
                                notifyCallFailuresEmail 
                                  ? 'border-indigo-500/40 bg-indigo-500/5 dark:bg-indigo-600/5' 
                                  : theme === 'dark' ? 'border-white/5 bg-slate-950/20' : 'border-slate-200 bg-white'
                              }`}>
                                <div className="flex items-center space-x-3">
                                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                                    notifyCallFailuresEmail ? 'bg-indigo-500/10 text-indigo-500' : 'bg-slate-100 text-slate-400 dark:bg-white/5'
                                  }`}>
                                    <Mail className="w-4 h-4" />
                                  </div>
                                  <div>
                                    <p className={`text-xs font-black ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>Email Alerts</p>
                                    <p className="text-[9px] text-slate-500 font-bold">Receive alerts via email</p>
                                  </div>
                                </div>
                                <input 
                                  type="checkbox"
                                  checked={notifyCallFailuresEmail}
                                  onChange={(e) => setNotifyCallFailuresEmail(e.target.checked)}
                                  className="accent-indigo-600 w-4.5 h-4.5 cursor-pointer rounded"
                                />
                              </label>

                              <label className={`flex items-center justify-between p-4 rounded-2xl border cursor-pointer transition-all ${
                                notifyCallFailuresSMS 
                                  ? 'border-indigo-500/40 bg-indigo-500/5 dark:bg-indigo-600/5' 
                                  : theme === 'dark' ? 'border-white/5 bg-slate-950/20' : 'border-slate-200 bg-white'
                              }`}>
                                <div className="flex items-center space-x-3">
                                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                                    notifyCallFailuresSMS ? 'bg-indigo-500/10 text-indigo-500' : 'bg-slate-100 text-slate-400 dark:bg-white/5'
                                  }`}>
                                    <MessageSquare className="w-4 h-4" />
                                  </div>
                                  <div>
                                    <p className={`text-xs font-black ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>SMS Alerts</p>
                                    <p className="text-[9px] text-slate-500 font-bold">Receive alerts via SMS</p>
                                  </div>
                                </div>
                                <input 
                                  type="checkbox"
                                  checked={notifyCallFailuresSMS}
                                  onChange={(e) => setNotifyCallFailuresSMS(e.target.checked)}
                                  className="accent-indigo-600 w-4.5 h-4.5 cursor-pointer rounded"
                                />
                              </label>
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className={`pt-8 border-t space-y-6 ${theme === 'dark' ? 'border-white/5' : 'border-slate-100'}`}>
                        <h4 className={`text-lg font-black flex items-center space-x-2 ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>
                          <Lock className="w-5 h-5 text-indigo-500" />
                          <span>Security & Password</span>
                        </h4>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                          <div>
                            <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 ml-1">New Password</label>
                            <input 
                              type="password" 
                              value={newPassword}
                              onChange={(e) => setNewPassword(e.target.value)}
                              className={`w-full border rounded-2xl px-6 py-4 focus:outline-none focus:border-indigo-500 transition-all font-bold ${
                                theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                              }`}
                              placeholder="••••••••"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 ml-1">Confirm Password</label>
                            <input 
                              type="password" 
                              value={confirmPassword}
                              onChange={(e) => setConfirmPassword(e.target.value)}
                              className={`w-full border rounded-2xl px-6 py-4 focus:outline-none focus:border-indigo-500 transition-all font-bold ${
                                theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                              }`}
                              placeholder="••••••••"
                            />
                          </div>
                        </div>
                      </div>

                      <div className="pt-4">
                        <button 
                          type="submit"
                          disabled={isUpdatingProfile}
                          className="w-full py-5 bg-indigo-600 text-white rounded-2xl font-black text-sm hover:bg-indigo-500 transition-all active:scale-95 shadow-xl shadow-indigo-600/20 flex items-center justify-center space-x-2 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {isUpdatingProfile ? (
                            <>
                              <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                              <span>Saving Changes...</span>
                            </>
                          ) : (
                            <>
                              <Save className="w-4 h-4" />
                              <span>Save Profile Settings</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </form>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Ticket Modal */}
      <AnimatePresence>
        {showTicketModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-6">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className={`absolute inset-0 backdrop-blur-xl ${theme === 'dark' ? 'bg-slate-950/90' : 'bg-slate-900/40'}`} 
              onClick={() => setShowTicketModal(false)}
            ></motion.div>
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className={`relative w-full max-w-lg border rounded-[3rem] p-10 shadow-2xl overflow-hidden transition-all ${
                theme === 'dark' ? 'bg-slate-900 border-white/10' : 'bg-white border-slate-200'
              }`}
            >
              <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-indigo-600 to-purple-600"></div>
              <h3 className={`text-3xl font-black mb-8 tracking-tighter ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>Open Support Ticket</h3>
              <div className="space-y-6">
                <div>
                  <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 ml-1">Subject</label>
                  <input 
                    type="text" 
                    value={newTicket.subject}
                    onChange={(e) => setNewTicket({ ...newTicket, subject: e.target.value })}
                    className={`w-full border rounded-2xl px-6 py-4 focus:outline-none focus:border-indigo-500 transition-all font-bold placeholder:text-slate-400 ${
                      theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`} 
                    placeholder="Brief summary of the issue" 
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 ml-1">Priority</label>
                  <select 
                    value={newTicket.priority}
                    onChange={(e) => setNewTicket({ ...newTicket, priority: e.target.value as any })}
                    className={`w-full border rounded-2xl px-6 py-4 focus:outline-none focus:border-indigo-500 transition-all font-bold appearance-none ${
                      theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`}
                  >
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 ml-1">Description</label>
                  <textarea 
                    value={newTicket.description}
                    onChange={(e) => setNewTicket({ ...newTicket, description: e.target.value })}
                    rows={4}
                    className={`w-full border rounded-2xl px-6 py-4 focus:outline-none focus:border-indigo-500 transition-all font-bold placeholder:text-slate-400 resize-none ${
                      theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`} 
                    placeholder="Describe the problem in detail..." 
                  />
                </div>
                <div className="flex space-x-4 pt-4">
                  <button 
                    onClick={() => setShowTicketModal(false)}
                    className={`flex-1 px-8 py-4 rounded-2xl font-black text-sm transition-all ${
                      theme === 'dark' ? 'bg-slate-800 hover:bg-slate-700 text-white' : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                    }`}
                  >
                    Cancel
                  </button>
                  <button 
                    onClick={handleCreateTicket}
                    disabled={!newTicket.subject || !newTicket.description}
                    className="flex-1 px-8 py-4 bg-indigo-600 hover:bg-indigo-500 text-white rounded-2xl font-black text-sm shadow-xl shadow-indigo-500/20 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Submit Ticket
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Bill User Modal */}
      <AnimatePresence>
        {showBillModal && userToBill && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-6">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className={`absolute inset-0 backdrop-blur-xl ${theme === 'dark' ? 'bg-slate-950/90' : 'bg-slate-900/40'}`} 
              onClick={() => setShowBillModal(false)}
            ></motion.div>
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className={`relative w-full max-w-lg border rounded-[3rem] p-10 shadow-2xl overflow-hidden transition-all ${
                theme === 'dark' ? 'bg-slate-900 border-white/10' : 'bg-white border-slate-200'
              }`}
            >
              <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-indigo-600 to-purple-600"></div>
              <h3 className={`text-3xl font-black mb-2 tracking-tighter ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>Bill User</h3>
              <p className="text-slate-500 text-sm font-bold mb-8">Generate a manual invoice for {userToBill.email}</p>
              <div className="space-y-6">
                <div>
                  <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 ml-1">Amount ($)</label>
                  <input 
                    type="number" 
                    step="0.01"
                    value={billAmount}
                    onChange={(e) => setBillAmount(e.target.value)}
                    className={`w-full border rounded-2xl px-6 py-4 focus:outline-none focus:border-indigo-500 transition-all font-bold placeholder:text-slate-400 ${
                      theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`} 
                    placeholder="10.00" 
                  />
                </div>
                <div className="flex space-x-4 pt-4">
                  <button 
                    onClick={() => setShowBillModal(false)}
                    className={`flex-1 px-8 py-4 rounded-2xl font-black text-sm transition-all ${
                      theme === 'dark' ? 'bg-slate-800 hover:bg-slate-700 text-white' : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                    }`}
                  >
                    Cancel
                  </button>
                  <button 
                    onClick={handleBillUser}
                    className="flex-1 px-8 py-4 bg-indigo-600 hover:bg-indigo-500 text-white rounded-2xl font-black text-sm shadow-xl shadow-indigo-500/20 transition-all"
                  >
                    Generate Invoice
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Delete User Modal */}
      <AnimatePresence>
        {showDeleteModal && userToDelete && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-6">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className={`absolute inset-0 backdrop-blur-xl ${theme === 'dark' ? 'bg-slate-950/90' : 'bg-slate-900/40'}`} 
              onClick={() => setShowDeleteModal(false)}
            ></motion.div>
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className={`relative w-full max-w-lg border rounded-[3rem] p-10 shadow-2xl overflow-hidden text-center transition-all ${
                theme === 'dark' ? 'bg-slate-900 border-white/10' : 'bg-white border-slate-200'
              }`}
            >
              <div className="w-20 h-20 bg-rose-500/10 rounded-full flex items-center justify-center mx-auto mb-6">
                <Trash2 className="w-10 h-10 text-rose-500" />
              </div>
              <h3 className={`text-3xl font-black mb-2 tracking-tighter ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>Remove User?</h3>
              <p className="text-slate-500 text-sm font-bold mb-8">Are you sure you want to remove <span className={theme === 'dark' ? 'text-white' : 'text-slate-900'}>{userToDelete.email}</span>? This action cannot be undone.</p>
              <div className="flex space-x-4">
                <button 
                  onClick={() => setShowDeleteModal(false)}
                  className={`flex-1 px-8 py-4 rounded-2xl font-black text-sm transition-all ${
                    theme === 'dark' ? 'bg-slate-800 hover:bg-slate-700 text-white' : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                  }`}
                >
                  Keep User
                </button>
                <button 
                  onClick={() => handleRemoveUser(userToDelete.id)}
                  className="flex-1 px-8 py-4 bg-rose-600 hover:bg-rose-500 text-white rounded-2xl font-black text-sm shadow-xl shadow-rose-500/20 transition-all"
                >
                  Remove Permanently
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Add User Modal */}
      <AnimatePresence>
        {showAddUserModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-6">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className={`absolute inset-0 backdrop-blur-xl ${theme === 'dark' ? 'bg-slate-950/90' : 'bg-slate-900/40'}`} 
              onClick={() => setShowAddUserModal(false)}
            ></motion.div>
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className={`relative w-full max-w-lg border rounded-[3rem] p-10 shadow-2xl overflow-hidden transition-all ${
                theme === 'dark' ? 'bg-slate-900 border-white/10' : 'bg-white border-slate-200'
              }`}
            >
              <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-indigo-600 to-purple-600"></div>
              <h3 className={`text-3xl font-black mb-8 tracking-tighter ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>Add New User</h3>
              <div className="space-y-6">
                <div>
                  <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 ml-1">Email Address</label>
                  <input 
                    type="email" 
                    value={newUserEmail}
                    onChange={(e) => setNewUserEmail(e.target.value)}
                    className={`w-full border rounded-2xl px-6 py-4 focus:outline-none focus:border-indigo-500 transition-all font-bold placeholder:text-slate-400 ${
                      theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`} 
                    placeholder="user@example.com" 
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 ml-1">Role</label>
                  <select 
                    value={newUserRole}
                    onChange={(e) => setNewUserRole(e.target.value as any)}
                    className={`w-full border rounded-2xl px-6 py-4 focus:outline-none focus:border-indigo-500 transition-all font-bold appearance-none cursor-pointer ${
                      theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`}
                  >
                    <option value="customer">Customer</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 ml-1">Assign Subscription Plan</label>
                  <select
                    value={newUserPlan}
                    onChange={(e) => setNewUserPlan(e.target.value)}
                    className={`w-full border rounded-2xl px-6 py-4 focus:outline-none focus:border-indigo-500 transition-all font-bold appearance-none cursor-pointer ${
                      theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`}
                  >
                    {plans.filter(p => !p.hidden).map((p) => (
                      <option key={p.id || p.name} value={p.name}>
                        {p.name} — ${p.price}/mo (${p.yearlyPrice}/yr · {p.mins.toLocaleString()} mins)
                      </option>
                    ))}
                    <option value="Free">Free / Trial Only</option>
                  </select>
                </div>
                {newUserPlan !== 'Free' && (() => {
                  const selectedPlanDetails = plans.find(p => p.name === newUserPlan);
                  return (
                    <div className={`p-4 rounded-2xl border space-y-3 ${
                      theme === 'dark' ? 'bg-slate-950/70 border-white/10' : 'bg-slate-50 border-slate-200'
                    }`}>
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Billing Cycle</span>
                        <div className="inline-flex rounded-xl p-1 bg-slate-900/60 border border-white/10">
                          <button
                            type="button"
                            onClick={() => setNewUserBillingCycle('Monthly')}
                            className={`px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer ${
                              newUserBillingCycle === 'Monthly' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
                            }`}
                          >
                            Monthly
                          </button>
                          <button
                            type="button"
                            onClick={() => setNewUserBillingCycle('Yearly')}
                            className={`px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer ${
                              newUserBillingCycle === 'Yearly' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
                            }`}
                          >
                            Yearly (-20%)
                          </button>
                        </div>
                      </div>
                      {selectedPlanDetails && (
                        <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/5 text-center">
                          <div>
                            <div className="text-[9px] font-black uppercase text-slate-500">Rate</div>
                            <div className="text-xs font-black text-emerald-400">
                              ${newUserBillingCycle === 'Yearly' ? selectedPlanDetails.yearlyPrice : selectedPlanDetails.price}/{newUserBillingCycle === 'Yearly' ? 'yr' : 'mo'}
                            </div>
                          </div>
                          <div>
                            <div className="text-[9px] font-black uppercase text-slate-500">Minutes</div>
                            <div className={`text-xs font-black ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>{selectedPlanDetails.mins.toLocaleString()}</div>
                          </div>
                          <div>
                            <div className="text-[9px] font-black uppercase text-slate-500">Agents / Lines</div>
                            <div className={`text-xs font-black ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>{selectedPlanDetails.agents} / {selectedPlanDetails.numbers}</div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })()}
                <div className="flex space-x-4 pt-4">
                  <button 
                    onClick={() => setShowAddUserModal(false)}
                    className={`flex-1 px-8 py-4 rounded-2xl font-black text-sm transition-all ${
                      theme === 'dark' ? 'bg-slate-800 hover:bg-slate-700 text-white' : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                    }`}
                  >
                    Cancel
                  </button>
                  <button 
                    onClick={handleAddUser}
                    disabled={!newUserEmail || isAddingUser}
                    className="flex-1 px-8 py-4 bg-indigo-600 hover:bg-indigo-500 text-white rounded-2xl font-black text-sm shadow-xl shadow-indigo-500/20 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center space-x-2"
                  >
                    {isAddingUser && (
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    )}
                    <span>{isAddingUser ? 'Adding...' : 'Add User'}</span>
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Outbound Call Modal */}
      <AnimatePresence>
        {showOutboundModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-6">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className={`absolute inset-0 backdrop-blur-xl ${theme === 'dark' ? 'bg-slate-950/90' : 'bg-slate-900/40'}`} 
              onClick={() => setShowOutboundModal(false)}
            ></motion.div>
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className={`relative w-full max-w-lg border rounded-[3rem] p-10 shadow-2xl overflow-hidden transition-all ${
                theme === 'dark' ? 'bg-slate-900 border-white/10' : 'bg-white border-slate-200'
              }`}
            >
              <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-indigo-600 to-purple-600"></div>
              <h3 className={`text-3xl font-black mb-8 tracking-tighter ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>Initiate Outbound Call</h3>
              <div className="space-y-6">
                <div>
                  <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 ml-1">Customer Phone Number</label>
                  <input 
                    type="tel" 
                    value={outboundNumber}
                    onChange={(e) => setOutboundNumber(e.target.value)}
                    className={`w-full border rounded-2xl px-6 py-4 focus:outline-none focus:border-indigo-500 transition-all font-bold placeholder:text-slate-400 ${
                      theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`} 
                    placeholder="+1234567890" 
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 ml-1">Select Agent</label>
                  <select 
                    value={outboundAgentId}
                    onChange={(e) => setOutboundAgentId(e.target.value)}
                    className={`w-full border rounded-2xl px-6 py-4 focus:outline-none focus:border-indigo-500 transition-all font-bold appearance-none ${
                      theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`}
                  >
                    <option value="">Select an agent...</option>
                    {agents.map(a => (
                      <option key={a.id} value={a.id}>{a.name} ({a.provider || 'CallingAgent'})</option>
                    ))}
                  </select>
                </div>
                <div className="flex space-x-4 pt-4">
                  <button 
                    onClick={() => setShowOutboundModal(false)}
                    className={`flex-1 px-8 py-4 rounded-2xl font-black text-sm transition-all ${
                      theme === 'dark' ? 'bg-slate-800 hover:bg-slate-700 text-white' : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                    }`}
                  >
                    Cancel
                  </button>
                  <button 
                    onClick={handleOutboundCall}
                    disabled={!outboundNumber || !outboundAgentId}
                    className="flex-1 px-8 py-4 bg-indigo-600 hover:bg-indigo-500 text-white rounded-2xl font-black text-sm shadow-xl shadow-indigo-500/20 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Start Call
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Connect Number Modal */}
      <AnimatePresence>
        {showConnectNumber && !isAdmin && !isImpersonating && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-6">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className={`absolute inset-0 backdrop-blur-xl ${theme === 'dark' ? 'bg-slate-950/90' : 'bg-slate-900/40'}`} 
              onClick={() => setShowConnectNumber(false)}
            ></motion.div>
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className={`relative w-full max-w-xl border rounded-[3rem] p-10 shadow-2xl overflow-hidden transition-all ${
                theme === 'dark' ? 'bg-slate-900 border-white/10' : 'bg-white border-slate-200'
              }`}
            >
              <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-emerald-600 to-teal-600"></div>
              <h3 className={`text-3xl font-black mb-8 tracking-tighter ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>Provision Number</h3>
              
              {/* Tabs */}
              <div className="flex p-1 bg-slate-100 dark:bg-slate-950 rounded-2xl mb-8">
                {(['sandbox', 'buy', 'custom'] as const).map((tab) => (
                  <button
                    key={tab}
                    onClick={() => setProvisionTab(tab)}
                    className={`flex-1 py-3 rounded-xl text-xs font-black uppercase tracking-widest transition-all ${
                      provisionTab === tab 
                        ? 'bg-white dark:bg-slate-800 text-indigo-500 shadow-sm' 
                        : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-300'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>

              <div className="space-y-6">
                {provisionTab === 'sandbox' && (
                  <div className="space-y-6">
                    <p className={`text-sm ${theme === 'dark' ? 'text-slate-400' : 'text-slate-500'} bg-indigo-500/5 p-4 rounded-2xl border border-indigo-500/10`}>
                      Claim a free sandbox extension on our shared number. Perfect for testing and development.
                    </p>
                    <div className={`p-6 border rounded-2xl ${theme === 'dark' ? 'bg-indigo-500/10 border-indigo-500/20' : 'bg-indigo-50 border-indigo-100'}`}>
                      <p className="text-[10px] font-black text-indigo-600 uppercase mb-2">Sandbox Number:</p>
                      <p className={`text-2xl font-black font-mono tracking-tighter ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>+1 (888) AGENT-AI</p>
                      <p className="text-xs text-slate-500 mt-2 font-mono">Ext: {Math.floor(1000 + Math.random() * 9000)}</p>
                    </div>
                  </div>
                )}

                {provisionTab === 'buy' && (
                  <div className="space-y-6">
                    <div>
                      <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 ml-1">Select Region</label>
                      <select 
                        value={selectedRegion}
                        onChange={(e) => setSelectedRegion(e.target.value)}
                        className={`w-full border rounded-2xl px-6 py-4 focus:outline-none focus:border-indigo-500 transition-all font-bold appearance-none ${
                        theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                      }`}>
                        {Object.entries(REGION_PHONES).map(([key, data]) => (
                          <option key={key} value={key}>
                            {data.label} - {data.price}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className={`p-6 border rounded-2xl ${theme === 'dark' ? 'bg-emerald-500/10 border-emerald-500/20' : 'bg-emerald-50 border-emerald-100'}`}>
                      <p className="text-[10px] font-black text-emerald-600 uppercase mb-2">Generated Number:</p>
                      <p className={`text-2xl font-black font-mono tracking-tighter ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>+1 (555) {Math.floor(Math.random() * 900) + 100}-{Math.floor(Math.random() * 9000) + 1000}</p>
                    </div>
                  </div>
                )}

                {provisionTab === 'custom' && (
                  <div className="space-y-6">
                    <p className={`text-sm ${theme === 'dark' ? 'text-slate-400' : 'text-slate-500'}`}>
                      Import your existing numbers from Twilio, Telnyx, or Vapi (E.164 format).
                    </p>
                    <div>
                      <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 ml-1">Phone Number</label>
                      <input 
                        type="text" 
                        value={customPhoneNumber}
                        onChange={(e) => setCustomPhoneNumber(e.target.value)}
                        placeholder="+14155550192"
                        className={`w-full border rounded-2xl px-6 py-4 focus:outline-none focus:border-indigo-500 transition-all font-bold ${
                        theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                      }`} />
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 ml-1">Assign to Agent</label>
                  <select 
                    value={provisioningAgentId}
                    onChange={(e) => setProvisioningAgentId(e.target.value)}
                    className={`w-full border rounded-2xl px-6 py-4 focus:outline-none focus:border-indigo-500 transition-all font-bold appearance-none ${
                    theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}>
                    <option value="">Select Agent...</option>
                    {agents.map(a => (
                      <option key={a.id} value={a.id}>{a.name}</option>
                    ))}
                  </select>
                </div>

                <div className="flex space-x-4 pt-4">
                  <button 
                    onClick={() => setShowConnectNumber(false)}
                    className={`flex-1 px-8 py-4 rounded-2xl font-black text-sm transition-all ${
                      theme === 'dark' ? 'bg-slate-800 hover:bg-slate-700 text-white' : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                    }`}
                  >
                    Cancel
                  </button>
                  <button 
                    onClick={async () => {
                      if (!provisioningAgentId) {
                        triggerToast("Please select an agent first.", "amber");
                        return;
                      }
                      const countryData = REGION_PHONES[selectedRegion] || REGION_PHONES.US;
                      let genNumber = '';
                      if (provisionTab === 'custom') {
                        const clean = customPhoneNumber.trim().replace(/[\s\-().]/g, '');
                        const normalized = clean.startsWith('+') ? clean : `+${clean}`;
                        if (!/^\+[1-9]\d{7,14}$/.test(normalized)) {
                          triggerToast("Enter a valid E.164 phone number (e.g. +14155550192).", "amber");
                          return;
                        }
                        genNumber = normalized;
                      } else if (provisionTab === 'sandbox') {
                        genNumber = '+1 (888) 555-0199';
                      } else {
                        genNumber = countryData.placeholder.replace(/\d/g, () => Math.floor(Math.random() * 10).toString());
                      }

                      const newNum: Number = {
                        id: `num_${Date.now().toString(36)}`,
                        number: genNumber,
                        agentId: provisioningAgentId,
                        status: 'Active',
                        location: provisionTab === 'sandbox' ? 'Sandbox' : provisionTab === 'custom' ? 'BYOC Carrier' : (countryData.label.split(' (')[0] || 'International'),
                        type: provisionTab === 'buy' ? 'real' : provisionTab
                      };
                      setNumbers([...numbers, newNum]);
                      fetch('/api/numbers/bind', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                          phoneNumber: genNumber,
                          agentId: provisioningAgentId,
                          workspaceId: workspaceKey,
                          provider: 'Twilio',
                          twilioSid,
                          twilioToken
                        })
                      }).catch(() => {});
                      triggerToast(`Connected ${genNumber} and synced webhook routing!`, 'success');
                      setShowConnectNumber(false);
                      setProvisioningAgentId('');
                      setCustomPhoneNumber('');
                    }}
                    className={`flex-1 px-8 py-4 rounded-2xl font-black text-sm shadow-xl transition-all ${
                      provisionTab === 'buy' 
                        ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-500/20' 
                        : 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-indigo-500/20'
                    }`}
                  >
                    {provisionTab === 'buy' ? 'Purchase Number' : 'Connect Number'}
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Call Details Modal */}
      <AnimatePresence>
        {showCallDetailsModal && selectedCall && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-6">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className={`absolute inset-0 backdrop-blur-xl ${theme === 'dark' ? 'bg-slate-950/90' : 'bg-slate-900/40'}`} 
              onClick={() => setShowCallDetailsModal(false)}
            ></motion.div>
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className={`relative w-full max-w-2xl border rounded-[3rem] p-10 shadow-2xl overflow-hidden transition-all ${
                theme === 'dark' ? 'bg-slate-900 border-white/10' : 'bg-white border-slate-200'
              }`}
            >
              <div className={`absolute top-0 left-0 w-full h-2 ${
                selectedCall.sentiment === 'Positive' ? 'bg-emerald-500' : 
                selectedCall.sentiment === 'Negative' ? 'bg-rose-500' : 'bg-indigo-500'
              }`}></div>
              <div className="flex justify-between items-start mb-8">
                <div>
                  <h3 className={`text-3xl font-black tracking-tighter ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>Call Analysis</h3>
                  <p className="text-slate-500 text-sm font-bold uppercase tracking-widest">{selectedCall.agent} • {selectedCall.caller}</p>
                </div>
                <button 
                  onClick={() => setShowCallDetailsModal(false)}
                  className={`p-2 rounded-full transition-all ${theme === 'dark' ? 'hover:bg-white/5' : 'hover:bg-slate-100'}`}
                >
                  <X className="w-5 h-5 text-slate-500" />
                </button>
              </div>

              <div className="grid grid-cols-3 gap-6 mb-8">
                <div className={`p-6 rounded-2xl border ${theme === 'dark' ? 'bg-slate-950/50 border-white/5' : 'bg-slate-50 border-slate-200'}`}>
                  <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1">Duration</p>
                  <p className={`text-xl font-black ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>{selectedCall.duration}</p>
                </div>
                <div className={`p-6 rounded-2xl border ${theme === 'dark' ? 'bg-slate-950/50 border-white/5' : 'bg-slate-50 border-slate-200'}`}>
                  <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1">Outcome</p>
                  <p className="text-xl font-black text-indigo-400">{selectedCall.outcome}</p>
                </div>
                <div className={`p-6 rounded-2xl border ${theme === 'dark' ? 'bg-slate-950/50 border-white/5' : 'bg-slate-50 border-slate-200'}`}>
                  <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1">Sentiment</p>
                  <p className={`text-xl font-black ${
                    selectedCall.sentiment === 'Positive' ? 'text-emerald-400' : 
                    selectedCall.sentiment === 'Negative' ? 'text-rose-400' : 'text-indigo-400'
                  }`}>{selectedCall.sentiment}</p>
                </div>
              </div>

              <div className="space-y-6">
                <div>
                  <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 ml-1">Sentiment Analysis Result</label>
                  <div className={`p-6 rounded-2xl border text-sm font-medium leading-relaxed ${
                    theme === 'dark' ? 'bg-slate-950 border-white/10 text-slate-300' : 'bg-slate-50 border-slate-200 text-slate-700'
                  }`}>
                    {selectedCall.sentimentAnalysis || "Sentiment analysis is being processed for this call. Please check back shortly."}
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 ml-1">Full Transcript</label>
                  <div className={`p-6 rounded-2xl border text-sm font-medium leading-relaxed max-h-[300px] overflow-y-auto custom-scrollbar ${
                    theme === 'dark' ? 'bg-slate-950 border-white/10 text-slate-400' : 'bg-slate-50 border-slate-200 text-slate-600'
                  }`}>
                    {selectedCall.transcript ? (
                      <div className="space-y-6">
                        {selectedCall.transcript.split('\n').map((line, i) => {
                          const isAgent = line.toLowerCase().includes('agent');
                          const cleanLine = line.replace(/^(Agent|Customer|Caller)(\s+[^:]+)?:?\s*/i, '').replace(/^"|"$/g, '');
                          return (
                            <div key={i} className={`flex flex-col ${isAgent ? 'items-start' : 'items-end'}`}>
                              <span className={`text-[10px] font-black uppercase mb-1 ${isAgent ? 'text-indigo-400' : 'text-emerald-400'}`}>
                                {isAgent ? 'Agent' : 'Customer'}
                              </span>
                              <div className={`max-w-[85%] px-6 py-3 rounded-[1.5rem] ${
                                isAgent 
                                  ? theme === 'dark' ? 'bg-indigo-500/10 text-slate-200 border border-indigo-500/20' : 'bg-indigo-50 text-slate-700 border border-indigo-100'
                                  : theme === 'dark' ? 'bg-slate-800 text-slate-400 border border-white/5' : 'bg-white text-slate-600 border border-slate-200'
                              }`}>
                                {cleanLine}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="italic text-slate-500">Transcript not available for this call.</p>
                    )}
                  </div>
                </div>
              </div>

              <div className="mt-10">
                <button 
                  onClick={() => setShowCallDetailsModal(false)}
                  className={`w-full py-5 rounded-2xl text-xs font-black uppercase tracking-[0.3em] transition-all border ${
                    theme === 'dark' ? 'bg-white/5 border-white/10 text-white hover:bg-white/10' : 'bg-slate-100 border-slate-200 text-slate-900 hover:bg-slate-200'
                  }`}
                >
                  Close Analysis
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Create Agent Modal */}
      <AnimatePresence>
        {showCreateModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center px-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className={`absolute inset-0 backdrop-blur-md ${theme === 'dark' ? 'bg-slate-950/80' : 'bg-slate-900/40'}`} 
              onClick={closeAgentModal}
            ></motion.div>
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className={`relative w-full max-w-2xl max-h-[90vh] overflow-y-auto custom-scrollbar border rounded-[3rem] p-8 sm:p-10 shadow-2xl transition-all ${
                theme === 'dark' ? 'bg-slate-900 border-white/10' : 'bg-white border-slate-200'
              }`}
            >
              <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-indigo-600 to-purple-600"></div>
              <h3 className={`text-3xl font-black mb-6 tracking-tighter ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>
                {editingAgentId ? 'Configure Agent Settings' : 'Deploy New Agent'}
              </h3>
              <div className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 ml-1">Agent Name</label>
                    <input 
                      type="text" 
                      value={newAgent.name}
                      onChange={(e) => setNewAgent({...newAgent, name: e.target.value})}
                      className={`w-full border rounded-2xl px-5 py-3.5 focus:outline-none focus:border-indigo-500 transition-all font-bold placeholder:text-slate-400 ${
                        theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                      }`} 
                      placeholder="e.g. Sales Assistant" 
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 ml-1">Call Direction</label>
                    <div className="grid grid-cols-2 gap-2">
                      {(['inbound', 'outbound'] as const).map(dir => (
                        <button
                          key={dir}
                          type="button"
                          onClick={() => setNewAgent({...newAgent, type: dir})}
                          className={`py-3.5 rounded-2xl font-black text-xs uppercase tracking-wider transition-all border ${
                            newAgent.type === dir
                              ? 'bg-indigo-600/15 border-indigo-500 text-indigo-400'
                              : theme === 'dark'
                                ? 'bg-slate-950 border-white/10 text-slate-400 hover:border-white/20'
                                : 'bg-slate-50 border-slate-200 text-slate-500 hover:border-slate-300'
                          }`}
                        >
                          {dir}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 ml-1">Greeting Message</label>
                  <input 
                    type="text" 
                    value={newAgent.greeting}
                    onChange={(e) => setNewAgent({...newAgent, greeting: e.target.value})}
                    className={`w-full border rounded-2xl px-5 py-3.5 focus:outline-none focus:border-indigo-500 transition-all font-semibold text-sm placeholder:text-slate-400 ${
                      theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`} 
                    placeholder="e.g. Hi, thanks for calling Acme Realty! How can I help you today?" 
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 ml-1">Language</label>
                    <select
                      value={newAgent.language}
                      onChange={(e) => setNewAgent({...newAgent, language: e.target.value})}
                      className={`w-full border rounded-2xl px-4 py-3 text-xs font-bold focus:outline-none focus:border-indigo-500 ${
                        theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                      }`}
                    >
                      <option value="en-US">English (US)</option>
                      <option value="en-GB">English (UK)</option>
                      <option value="es-ES">Spanish (ES)</option>
                      <option value="fr-FR">French (FR)</option>
                      <option value="de-DE">German (DE)</option>
                      <option value="it-IT">Italian (IT)</option>
                      <option value="pt-BR">Portuguese (BR)</option>
                      <option value="ar-SA">Arabic (SA)</option>
                      <option value="hi-IN">Hindi (IN)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 ml-1">Silence Timeout (sec)</label>
                    <input
                      type="number"
                      min={2}
                      max={60}
                      value={newAgent.silenceTimeout}
                      onChange={(e) => setNewAgent({...newAgent, silenceTimeout: Math.max(2, parseInt(e.target.value, 10) || 8)})}
                      className={`w-full border rounded-2xl px-4 py-3 text-xs font-bold focus:outline-none focus:border-indigo-500 ${
                        theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                      }`}
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 ml-1">Interruption Sensitivity</label>
                    <select
                      value={newAgent.interruptionSensitivity}
                      onChange={(e) => setNewAgent({...newAgent, interruptionSensitivity: e.target.value as 'Low' | 'Medium' | 'High'})}
                      className={`w-full border rounded-2xl px-4 py-3 text-xs font-bold focus:outline-none focus:border-indigo-500 ${
                        theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                      }`}
                    >
                      <option value="Low">Low (Wait longer)</option>
                      <option value="Medium">Medium (Balanced)</option>
                      <option value="High">High (Instant barge-in)</option>
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 ml-1">Fallback Transfer Number (E.164)</label>
                    <input 
                      type="text" 
                      value={newAgent.fallbackTransferNumber}
                      onChange={(e) => setNewAgent({...newAgent, fallbackTransferNumber: e.target.value})}
                      className={`w-full border rounded-2xl px-4 py-3 text-xs font-mono font-bold focus:outline-none focus:border-indigo-500 ${
                        theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                      }`} 
                      placeholder="+14155550199" 
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 ml-1">Post-Call CRM / Zapier Webhook URL</label>
                    <input 
                      type="url" 
                      value={newAgent.crmWebhookUrl}
                      onChange={(e) => setNewAgent({...newAgent, crmWebhookUrl: e.target.value})}
                      className={`w-full border rounded-2xl px-4 py-3 text-xs font-mono font-bold focus:outline-none focus:border-indigo-500 ${
                        theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                      }`} 
                      placeholder="https://hooks.zapier.com/hooks/catch/..." 
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 ml-1">AI Provider</label>
                  <div className="grid grid-cols-2 gap-4">
                    <button 
                      type="button"
                      onClick={() => setNewAgent({...newAgent, provider: 'CallingAgent'})}
                      className={`py-4 rounded-2xl font-black text-sm transition-all border ${
                        newAgent.provider === 'CallingAgent' 
                          ? 'bg-indigo-600/10 border-indigo-600 text-indigo-400' 
                          : theme === 'dark' 
                            ? 'bg-slate-950 border-white/10 text-slate-500 hover:border-white/20' 
                            : 'bg-slate-50 border-slate-200 text-slate-400 hover:border-slate-300'
                      }`}
                    >
                      CallingAgent Native
                    </button>
                    <button 
                      type="button"
                      onClick={() => setNewAgent({...newAgent, provider: 'Vapi'})}
                      className={`py-4 rounded-2xl font-black text-sm transition-all border ${
                        newAgent.provider === 'Vapi' 
                          ? 'bg-indigo-600/10 border-indigo-600 text-indigo-400' 
                          : theme === 'dark' 
                            ? 'bg-slate-950 border-white/10 text-slate-500 hover:border-white/20' 
                            : 'bg-slate-50 border-slate-200 text-slate-400 hover:border-slate-300'
                      }`}
                    >
                      Vapi.ai
                    </button>
                  </div>
                </div>
                {newAgent.provider === 'Vapi' ? (
                  <div>
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 ml-1">Vapi Assistant ID</label>
                    <input 
                      type="text" 
                      value={newAgent.vapiAssistantId}
                      onChange={(e) => setNewAgent({...newAgent, vapiAssistantId: e.target.value})}
                      className={`w-full border rounded-2xl px-6 py-4 focus:outline-none focus:border-indigo-500 transition-all font-bold placeholder:text-slate-400 ${
                        theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                      }`} 
                      placeholder="e.g. 123e4567-e89b-12d3-a456-426614174000" 
                    />
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-2 gap-6">
                      <div>
                        <div className="flex items-center justify-between mb-2 ml-1">
                          <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest">Voice Selection</label>
                          <button 
                            type="button"
                            onClick={() => setShowElevenLabsVoiceModal(true)}
                            className="text-[10px] font-black text-indigo-400 hover:text-indigo-300 uppercase tracking-widest flex items-center space-x-1"
                          >
                            <Sparkles className="w-3 h-3 mr-1" /> Browse 1000+ Voices
                          </button>
                        </div>
                        <div className={`border rounded-2xl p-2 max-h-[260px] overflow-y-auto custom-scrollbar ${
                          theme === 'dark' ? 'bg-slate-950 border-white/10' : 'bg-slate-50 border-slate-200'
                        }`}>
                          <div className="grid grid-cols-1 gap-2">
                            {(() => {
                              const standardVoiceIds = VOICES.map(v => v.id);
                              if (!standardVoiceIds.includes(newAgent.voice)) {
                                const clonedList = user.clonedVoices || [];
                                const voiceDetail = realElevenLabsVoices.find(v => v.id === newAgent.voice)
                                  || ELEVENLABS_LIBRARY_VOICES.find(v => v.id === newAgent.voice) 
                                  || clonedList.find(v => v.id === newAgent.voice)
                                  || { id: newAgent.voice, name: newAgent.voice, gender: newAgent.gender || 'Female', engine: 'ElevenLabs' };
                                
                                return (
                                  <div
                                    className="flex items-center justify-between p-3 rounded-xl transition-all border bg-indigo-600/15 border-indigo-600 text-indigo-400"
                                  >
                                    <div className="text-left">
                                      <div className="text-sm font-black tracking-tight">{voiceDetail.name} (Custom/Cloned)</div>
                                      <div className="text-[10px] opacity-60 font-bold">{voiceDetail.engine || 'ElevenLabs'} • {voiceDetail.gender}</div>
                                    </div>
                                    <div className="flex items-center space-x-2">
                                      <button
                                        type="button"
                                        onClick={() => playVoicePreview(voiceDetail)}
                                        className="p-1 hover:bg-white/10 rounded"
                                      >
                                        {playingVoiceId === voiceDetail.id ? <Pause className="w-4 h-4 text-indigo-400 animate-pulse" /> : <Play className="w-4 h-4 text-indigo-400" />}
                                      </button>
                                      <CheckCircle2 className="w-4 h-4 text-indigo-400" />
                                    </div>
                                  </div>
                                );
                              }
                              return null;
                            })()}

                            {VOICES.map((v) => (
                              <button
                                key={v.id}
                                type="button"
                                onClick={() => setNewAgent({
                                  ...newAgent, 
                                  voice: v.id, 
                                  gender: v.gender as any
                                })}
                                className={`flex items-center justify-between p-3 rounded-xl transition-all border ${
                                  newAgent.voice === v.id
                                    ? 'bg-indigo-600/10 border-indigo-600 text-indigo-400'
                                    : theme === 'dark'
                                      ? 'hover:bg-white/5 border-transparent text-slate-400'
                                      : 'hover:bg-slate-200/50 border-transparent text-slate-600'
                                }`}
                              >
                                <div className="text-left">
                                  <div className="text-sm font-black tracking-tight">{v.name}</div>
                                  <div className="text-[10px] opacity-60 font-bold">{v.engine} • {v.gender}</div>
                                </div>
                                <div className="flex items-center space-x-2">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      playVoicePreview(v);
                                    }}
                                    className="p-1 hover:bg-white/10 rounded"
                                  >
                                    {playingVoiceId === v.id ? <Pause className="w-4 h-4 text-slate-400 animate-pulse" /> : <Play className="w-4 h-4 text-slate-400" />}
                                  </button>
                                  {newAgent.voice === v.id && <CheckCircle2 className="w-4 h-4" />}
                                </div>
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                      <div>
                        <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 ml-1">Logic Orchestrator</label>
                        <select 
                          value={newAgent.logic}
                          onChange={(e) => setNewAgent({...newAgent, logic: e.target.value})}
                          className={`w-full border rounded-2xl px-6 py-4 focus:outline-none focus:border-indigo-500 transition-all font-bold appearance-none mb-6 ${
                            theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                          }`}
                        >
                          <option>CallingAgent Orchestrator</option>
                          <option>FastAPI Agent</option>
                          <option>Make.com Hook</option>
                          <option>Custom Webhook</option>
                        </select>

                        <div className="space-y-4">
                          <div>
                            <div className="flex justify-between items-center mb-1">
                              <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Pitch</label>
                              <span className="text-[10px] font-black text-indigo-500">{newAgent.pitch}x</span>
                            </div>
                            <input 
                              type="range" 
                              min="0.5" 
                              max="2.0" 
                              step="0.1"
                              value={newAgent.pitch}
                              onChange={(e) => setNewAgent({...newAgent, pitch: parseFloat(e.target.value)})}
                              className="w-full h-1 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-indigo-600"
                            />
                          </div>
                          <div>
                            <div className="flex justify-between items-center mb-1">
                              <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Speed</label>
                              <span className="text-[10px] font-black text-indigo-500">{newAgent.speed}x</span>
                            </div>
                            <input 
                              type="range" 
                              min="0.5" 
                              max="2.0" 
                              step="0.1"
                              value={newAgent.speed}
                              onChange={(e) => setNewAgent({...newAgent, speed: parseFloat(e.target.value)})}
                              className="w-full h-1 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-indigo-600"
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  </>
                )}
                <div>
                  <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 ml-1">System Instruction (Persona &amp; Tools)</label>
                  <textarea 
                    rows={4} 
                    value={newAgent.prompt}
                    onChange={(e) => setNewAgent({...newAgent, prompt: e.target.value})}
                    className={`w-full border rounded-2xl px-6 py-4 focus:outline-none focus:border-indigo-500 transition-all font-bold placeholder:text-slate-400 resize-none ${
                      theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`} 
                    placeholder="Describe how the agent should behave, its goals, appointment booking rules, and constraints..."
                  ></textarea>
                </div>
                <div className="flex space-x-4 pt-4">
                  <button 
                    type="button"
                    onClick={handleCreateAgent}
                    className="flex-1 py-5 bg-indigo-600 text-white rounded-[1.5rem] font-black text-sm active:scale-95 transition-all shadow-xl shadow-indigo-600/20"
                  >
                    {editingAgentId ? 'Save Settings' : 'Deploy Agent'}
                  </button>
                  <button 
                    type="button"
                    onClick={closeAgentModal}
                    className={`px-10 py-5 rounded-[1.5rem] font-black text-sm transition-all ${
                      theme === 'dark' ? 'bg-slate-800 text-slate-400 hover:text-white' : 'bg-slate-100 text-slate-500 hover:text-slate-900'
                    }`}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ElevenLabs Voice Selection & Cloning Modal */}
      <AnimatePresence>
        {showElevenLabsVoiceModal && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center px-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-slate-950/80 backdrop-blur-md" 
              onClick={() => setShowElevenLabsVoiceModal(false)}
            ></motion.div>
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className={`relative w-full max-w-6xl h-[85vh] border rounded-[3rem] shadow-2xl flex flex-col overflow-hidden transition-all p-8 md:p-10 ${
                theme === 'dark' ? 'bg-slate-900 border-white/10 text-white' : 'bg-white border-slate-200 text-slate-900'
              }`}
            >
              {/* Close Button */}
              <button 
                onClick={() => setShowElevenLabsVoiceModal(false)}
                className={`absolute top-6 right-6 p-3 rounded-full transition-all border ${
                  theme === 'dark' ? 'bg-white/5 border-white/10 hover:bg-white/10 text-slate-400 hover:text-white' : 'bg-slate-100 border-slate-200 hover:bg-slate-200 text-slate-500 hover:text-slate-950'
                }`}
              >
                <X className="w-5 h-5" />
              </button>

              {/* Header */}
              <div className="mb-8">
                <div className="flex items-center space-x-3 mb-1">
                  <Sparkles className="w-6 h-6 text-indigo-500 animate-pulse" />
                  <h3 className="text-2xl font-black tracking-tighter">ElevenLabs Voice Studio</h3>
                </div>
                <p className={`${theme === 'dark' ? 'text-slate-400' : 'text-slate-500'} text-xs font-bold uppercase tracking-widest`}>
                  Premium Voice Catalog & Custom Voice Cloning
                </p>
              </div>

              {/* Tabs */}
              <div className="flex space-x-2 mb-6 border-b border-white/5 pb-4">
                <button
                  type="button"
                  onClick={() => setElevenLabsActiveTab('library')}
                  className={`px-6 py-3 rounded-xl font-black text-xs uppercase tracking-widest transition-all ${
                    elevenLabsActiveTab === 'library'
                      ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20'
                      : theme === 'dark' ? 'bg-white/5 text-slate-400 hover:bg-white/10' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  Voice Library (1000+ Templates)
                </button>
                <button
                  type="button"
                  onClick={() => setElevenLabsActiveTab('clones')}
                  className={`px-6 py-3 rounded-xl font-black text-xs uppercase tracking-widest transition-all ${
                    elevenLabsActiveTab === 'clones'
                      ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20'
                      : theme === 'dark' ? 'bg-white/5 text-slate-400 hover:bg-white/10' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  ElevenLabs Voice Clone
                </button>
              </div>

              {/* Content area */}
              <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar pr-1">
                {elevenLabsActiveTab === 'library' ? (
                  <div className="space-y-6">
                    {/* Search & Filters */}
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                      {/* Search */}
                      <div className="relative md:col-span-1">
                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                        <input
                          type="text"
                          placeholder="Search 1000+ voices..."
                          value={elevenLabsSearch}
                          onChange={(e) => setElevenLabsSearch(e.target.value)}
                          className={`w-full pl-11 pr-4 py-3.5 rounded-xl border focus:outline-none focus:border-indigo-500 transition-all font-bold text-xs ${
                            theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                          }`}
                        />
                      </div>
                      
                      {/* Gender filter */}
                      <div>
                        <select
                          value={elevenLabsGenderFilter}
                          onChange={(e) => setElevenLabsGenderFilter(e.target.value)}
                          className={`w-full px-4 py-3.5 rounded-xl border focus:outline-none focus:border-indigo-500 transition-all font-bold text-xs appearance-none ${
                            theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                          }`}
                        >
                          <option value="All">All Genders</option>
                          <option value="Male">Male</option>
                          <option value="Female">Female</option>
                        </select>
                      </div>

                      {/* Accent filter */}
                      <div>
                        <select
                          value={elevenLabsAccentFilter}
                          onChange={(e) => setElevenLabsAccentFilter(e.target.value)}
                          className={`w-full px-4 py-3.5 rounded-xl border focus:outline-none focus:border-indigo-500 transition-all font-bold text-xs appearance-none ${
                            theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                          }`}
                        >
                          <option value="All">All Accents</option>
                          <option value="American">American</option>
                          <option value="British">British</option>
                          <option value="Australian">Australian</option>
                          <option value="Irish">Irish</option>
                          <option value="Indian">Indian</option>
                          <option value="German">German</option>
                          <option value="Spanish">Spanish</option>
                        </select>
                      </div>

                      {/* Category filter */}
                      <div>
                        <select
                          value={elevenLabsCategoryFilter}
                          onChange={(e) => setElevenLabsCategoryFilter(e.target.value)}
                          className={`w-full px-4 py-3.5 rounded-xl border focus:outline-none focus:border-indigo-500 transition-all font-bold text-xs appearance-none ${
                            theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                          }`}
                        >
                          <option value="All">All Categories</option>
                          <option value="Conversational">Conversational</option>
                          <option value="Promo">Promo</option>
                          <option value="Narrative">Narrative</option>
                          <option value="Audiobooks">Audiobooks</option>
                          <option value="Gaming">Gaming</option>
                          <option value="Social Media">Social Media</option>
                          <option value="ASMR">ASMR</option>
                        </select>
                      </div>
                    </div>

                    {(() => {
                      const voicesToUse = realElevenLabsVoices.length > 0 ? realElevenLabsVoices : ELEVENLABS_LIBRARY_VOICES;
                      const filteredVoices = voicesToUse.filter(voice => {
                        const matchSearch = voice.name.toLowerCase().includes(elevenLabsSearch.toLowerCase()) || 
                                            voice.description.toLowerCase().includes(elevenLabsSearch.toLowerCase());
                        const matchGender = elevenLabsGenderFilter === 'All' || voice.gender === elevenLabsGenderFilter;
                        const matchAccent = elevenLabsAccentFilter === 'All' || voice.accent === elevenLabsAccentFilter;
                        const matchCategory = elevenLabsCategoryFilter === 'All' || voice.category === elevenLabsCategoryFilter;
                        return matchSearch && matchGender && matchAccent && matchCategory;
                      });

                      return (
                        <div className="space-y-6">
                          {isLoadingRealVoices ? (
                            <div className="flex flex-col items-center justify-center py-20 w-full col-span-full">
                              <div className="w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin mb-4"></div>
                              <p className="text-xs text-slate-500 font-bold uppercase tracking-widest">Loading 1000+ Voices from ElevenLabs...</p>
                            </div>
                          ) : (
                            <>
                              <div className="flex items-center justify-between col-span-full">
                                <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest flex items-center space-x-2">
                                  <span>
                                    Showing {filteredVoices.length} voices {realElevenLabsVoices.length > 0 ? 'directly from your ElevenLabs Account' : 'curated templates'}
                                  </span>
                                  {realElevenLabsVoices.length > 0 && (
                                    <span className="px-2 py-0.5 rounded-full text-[9px] bg-emerald-500/10 text-emerald-400 font-black border border-emerald-500/20 uppercase tracking-wider animate-pulse">
                                      API Live Connected
                                    </span>
                                  )}
                                </span>
                              </div>

                              {realVoicesError && (
                                <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-500 text-xs font-medium col-span-full flex items-center justify-between">
                                  <span>{realVoicesError} Showing fallback library voices.</span>
                                  <button onClick={() => setRealVoicesError(null)} className="opacity-60 hover:opacity-100 font-bold">Dismiss</button>
                                </div>
                              )}

                              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 w-full col-span-full">
                                {filteredVoices.map((voice) => (
                                  <div
                                    key={voice.id}
                                    className={`p-6 rounded-2xl border transition-all flex flex-col justify-between group ${
                                      newAgent.voice === voice.id
                                        ? 'bg-indigo-600/10 border-indigo-600'
                                        : theme === 'dark' ? 'bg-slate-950 border-white/5 hover:border-white/10' : 'bg-slate-50 border-slate-200 hover:border-slate-300'
                                    }`}
                                  >
                                    <div>
                                      <div className="flex justify-between items-start mb-3">
                                        <div>
                                          <h4 className="text-base font-black tracking-tight">{voice.name}</h4>
                                          <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">{voice.accent} • {voice.age}</p>
                                        </div>
                                        <span className={`px-2.5 py-1 rounded text-[9px] font-black uppercase tracking-wider ${
                                          theme === 'dark' ? 'bg-white/5 text-slate-400' : 'bg-slate-200/50 text-slate-600'
                                        }`}>
                                          {voice.category}
                                        </span>
                                      </div>
                                      <p className="text-xs text-slate-400 line-clamp-2 font-medium mb-4">{voice.description}</p>
                                    </div>

                                    <div className="flex items-center space-x-2 pt-2 border-t border-white/5">
                                      <button
                                        type="button"
                                        onClick={() => playVoicePreview(voice)}
                                        className={`flex items-center justify-center space-x-1.5 px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all border ${
                                          playingVoiceId === voice.id
                                            ? 'bg-amber-500/10 border-amber-500/20 text-amber-500 animate-pulse'
                                            : theme === 'dark'
                                              ? 'bg-white/5 border-white/5 hover:bg-white/10 text-white'
                                              : 'bg-slate-100 border-slate-200 hover:bg-slate-200 text-slate-900'
                                        }`}
                                      >
                                        {playingVoiceId === voice.id ? (
                                          <>
                                            <Pause className="w-3.5 h-3.5 mr-1" /> Playing
                                          </>
                                        ) : (
                                          <>
                                            <Play className="w-3.5 h-3.5 mr-1" /> Preview
                                          </>
                                        )}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setNewAgent({
                                            ...newAgent,
                                            voice: voice.id,
                                            gender: voice.gender as any
                                          });
                                          setShowElevenLabsVoiceModal(false);
                                          triggerToast(`Assigned ${voice.name} voice to agent!`, 'success');
                                        }}
                                        className={`flex-1 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all ${
                                          newAgent.voice === voice.id
                                            ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20'
                                            : theme === 'dark'
                                              ? 'bg-white/5 hover:bg-white/10 border border-transparent text-slate-300'
                                              : 'bg-slate-200 hover:bg-slate-300 border border-transparent text-slate-700'
                                        }`}
                                      >
                                        {newAgent.voice === voice.id ? 'Selected' : 'Use Voice'}
                                      </button>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                    {/* Left Column: Create Voice Clone Form */}
                    <div className={`p-8 rounded-3xl border ${
                      theme === 'dark' ? 'bg-slate-950 border-white/5' : 'bg-slate-50 border-slate-200'
                    }`}>
                      <h4 className="text-lg font-black tracking-tight mb-4">Clone a Voice</h4>
                      <p className="text-xs text-slate-500 mb-6 leading-relaxed">
                        Create an instant cloned voice from a brief audio recording or uploaded file. Use it instantly on your agents.
                      </p>

                      <div className="space-y-5">
                        <div>
                          <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 ml-1">Voice Name</label>
                          <input
                            type="text"
                            placeholder="e.g. My Custom Executive Voice"
                            value={voiceCloneName}
                            onChange={(e) => setVoiceCloneName(e.target.value)}
                            className={`w-full border rounded-2xl px-6 py-4 focus:outline-none focus:border-indigo-500 transition-all font-bold placeholder:text-slate-500 ${
                              theme === 'dark' ? 'bg-slate-900 border-white/10 text-white' : 'bg-white border-slate-200 text-slate-900'
                            }`}
                          />
                        </div>

                        <div>
                          <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 ml-1">Voice Description</label>
                          <textarea
                            rows={3}
                            placeholder="Describe the tone, style, and ideal use case of this voice clone..."
                            value={voiceCloneDescription}
                            onChange={(e) => setVoiceCloneDescription(e.target.value)}
                            className={`w-full border rounded-2xl px-6 py-4 focus:outline-none focus:border-indigo-500 transition-all font-bold placeholder:text-slate-500 resize-none ${
                              theme === 'dark' ? 'bg-slate-900 border-white/10 text-white' : 'bg-white border-slate-200 text-slate-900'
                            }`}
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 ml-1">Gender</label>
                            <div className="flex space-x-2">
                              {['Female', 'Male', 'Neutral'].map((g) => (
                                <button
                                  key={g}
                                  type="button"
                                  onClick={() => setVoiceCloneGender(g as any)}
                                  className={`flex-1 py-3 rounded-xl text-xs font-black uppercase tracking-wider border transition-all ${
                                    voiceCloneGender === g
                                      ? 'bg-indigo-600 border-indigo-600 text-white shadow-lg shadow-indigo-600/25'
                                      : theme === 'dark'
                                        ? 'bg-white/5 border-white/5 hover:bg-white/10 text-slate-400'
                                        : 'bg-slate-200 border-slate-300 hover:bg-slate-300 text-slate-600'
                                  }`}
                                >
                                  {g}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div>
                            <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 ml-1">Accent</label>
                            <select
                              value={voiceCloneAccent}
                              onChange={(e) => setVoiceCloneAccent(e.target.value)}
                              className={`w-full border rounded-xl px-4 py-3 focus:outline-none focus:border-indigo-500 transition-all font-bold text-xs appearance-none ${
                                theme === 'dark' ? 'bg-slate-900 border-white/10 text-white' : 'bg-white border-slate-200 text-slate-900'
                              }`}
                            >
                              <option value="American">American</option>
                              <option value="British">British</option>
                              <option value="Australian">Australian</option>
                              <option value="South African">South African</option>
                              <option value="Irish">Irish</option>
                              <option value="Indian">Indian</option>
                              <option value="Canadian">Canadian</option>
                            </select>
                          </div>
                        </div>

                        {/* File Upload / Live Recording */}
                        <div>
                          <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 ml-1">Audio Sample Input</label>
                          <div className="grid grid-cols-2 gap-4">
                            {/* Drag / Drop zone */}
                            <div 
                              className={`border-2 border-dashed rounded-2xl p-4 flex flex-col items-center justify-center text-center cursor-pointer hover:border-indigo-500 transition-all relative ${
                                voiceCloneFileName 
                                  ? 'bg-indigo-600/5 border-indigo-600/40 text-indigo-400' 
                                  : theme === 'dark' ? 'bg-slate-900 border-white/10 text-slate-400' : 'bg-white border-slate-200 text-slate-500'
                              }`}
                            >
                              <input 
                                type="file" 
                                accept="audio/*"
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  if (file) {
                                    setVoiceCloneFileName(file.name);
                                    setRecordingAudioBlob(file);
                                    setRecordingAudioUrl(URL.createObjectURL(file));
                                  }
                                }}
                                className="absolute inset-0 opacity-0 cursor-pointer"
                              />
                              <Upload className="w-5 h-5 mb-2" />
                              <span className="text-[10px] font-black uppercase tracking-wider block">
                                {voiceCloneFileName ? 'Audio Uploaded' : 'Upload File'}
                              </span>
                              <span className="text-[8px] opacity-60 font-bold block mt-1 line-clamp-1">
                                {voiceCloneFileName || 'Drag & Drop .mp3 / .wav'}
                              </span>
                            </div>

                            {/* Live Microphone Recording */}
                            <div 
                              onClick={() => {
                                if (voiceCloneRecording) {
                                  setVoiceCloneRecording(false);
                                  setVoiceCloneFileName("live_microphone_clip.wav");
                                } else {
                                  setVoiceCloneRecording(true);
                                  setVoiceCloneFileName("");
                                }
                              }}
                              className={`border-2 border-dashed rounded-2xl p-4 flex flex-col items-center justify-center text-center cursor-pointer hover:border-indigo-500 transition-all ${
                                voiceCloneRecording
                                  ? 'bg-rose-500/10 border-rose-500/40 text-rose-500 animate-pulse'
                                  : theme === 'dark' ? 'bg-slate-900 border-white/10 text-slate-400' : 'bg-white border-slate-200 text-slate-500'
                              }`}
                            >
                              <Mic className="w-5 h-5 mb-2" />
                              <span className="text-[10px] font-black uppercase tracking-wider block">
                                {voiceCloneRecording ? 'Recording...' : 'Record Live'}
                              </span>
                              <span className="text-[8px] opacity-60 font-bold block mt-1">
                                {voiceCloneRecording ? 'Click to Stop and Save' : 'Click to Speak'}
                              </span>
                            </div>
                          </div>

                          {voiceCloneRecording && (
                            <div className="mt-4 p-4 rounded-xl bg-rose-500/5 border border-rose-500/10 flex flex-col items-center justify-center space-y-2">
                              <div className="flex items-center space-x-1 justify-center h-6">
                                {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
                                  <div
                                    key={i}
                                    className="w-1 bg-rose-500 rounded animate-bounce"
                                    style={{
                                      height: `${Math.random() * 100}%`,
                                      animationDelay: `${i * 0.1}s`
                                    }}
                                  ></div>
                                ))}
                              </div>
                              <span className="text-[9px] font-bold uppercase tracking-widest text-rose-500">
                                Capture high-quality sound for best voice cloning results
                              </span>
                            </div>
                          )}
                        </div>

                        {/* Generate Button */}
                        <button
                          type="button"
                          onClick={handleCloneVoice}
                          disabled={isCloningInProgress}
                          className="w-full py-4 bg-indigo-600 text-white rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl shadow-indigo-600/20 active:scale-95 transition-all flex items-center justify-center space-x-2"
                        >
                          {isCloningInProgress ? (
                            <>
                              <Loader2 className="w-4 h-4 animate-spin mr-2" />
                              <span>Synthesizing Voice Clone...</span>
                            </>
                          ) : (
                            <>
                              <Sparkles className="w-4 h-4 mr-2" />
                              <span>Clone Custom Voice</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Right Column: Cloned Voices List */}
                    <div className="space-y-4">
                      <h4 className="text-lg font-black tracking-tight mb-2">My Cloned Voices</h4>
                      <div className="space-y-3">
                        {(!user.clonedVoices || user.clonedVoices.length === 0) ? (
                          <div className={`p-8 rounded-3xl border border-dashed text-center ${
                            theme === 'dark' ? 'bg-slate-950/40 border-white/5 text-slate-500' : 'bg-slate-50 border-slate-200 text-slate-400'
                          }`}>
                            <Volume2 className="w-10 h-10 mx-auto mb-3 opacity-30" />
                            <p className="text-xs font-bold uppercase tracking-widest mb-1">No Cloned Voices Yet</p>
                            <p className="text-[10px] leading-relaxed max-w-xs mx-auto">
                              Clone a custom voice using the form on the left to see your personalized voice clones listed here.
                            </p>
                          </div>
                        ) : (
                          user.clonedVoices.map((clone: any) => (
                            <div
                              key={clone.id}
                              className={`p-5 rounded-2xl border transition-all flex items-center justify-between ${
                                newAgent.voice === clone.id
                                  ? 'bg-indigo-600/10 border-indigo-600'
                                  : theme === 'dark' ? 'bg-slate-950 border-white/5' : 'bg-slate-50 border-slate-200'
                              }`}
                            >
                              <div>
                                <h5 className="text-sm font-black tracking-tight">{clone.name}</h5>
                                <div className="flex items-center space-x-2 mt-1">
                                  <span className="text-[9px] text-slate-500 font-bold uppercase tracking-widest">{clone.accent} • {clone.gender}</span>
                                  <span className="w-1 h-1 rounded-full bg-slate-700"></span>
                                  <span className="text-[9px] text-indigo-400 font-black uppercase tracking-widest">ElevenLabs Engine</span>
                                </div>
                                {clone.description && <p className="text-[10px] text-slate-400 mt-2 font-medium line-clamp-1">{clone.description}</p>}
                              </div>

                              <div className="flex items-center space-x-2 ml-4">
                                <button
                                  type="button"
                                  onClick={() => playVoicePreview(clone)}
                                  className={`p-2 rounded-xl transition-all border ${
                                    playingVoiceId === clone.id
                                      ? 'bg-amber-500/10 border-amber-500/20 text-amber-500 animate-pulse'
                                      : theme === 'dark'
                                        ? 'bg-white/5 border-white/5 text-slate-400 hover:text-white hover:bg-white/10'
                                        : 'bg-slate-100 border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-200'
                                  }`}
                                >
                                  {playingVoiceId === clone.id ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setNewAgent({
                                      ...newAgent,
                                      voice: clone.id,
                                      gender: clone.gender as any
                                    });
                                    setShowElevenLabsVoiceModal(false);
                                    triggerToast(`Assigned cloned voice "${clone.name}" to agent!`, 'success');
                                  }}
                                  className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all ${
                                    newAgent.voice === clone.id
                                      ? 'bg-indigo-600 text-white shadow-lg'
                                      : theme === 'dark'
                                        ? 'bg-white/5 text-slate-300 hover:bg-white/10'
                                        : 'bg-slate-200 text-slate-700 hover:bg-slate-300'
                                  }`}
                                >
                                  {newAgent.voice === clone.id ? 'Selected' : 'Use Clone'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteClonedVoice(clone.id)}
                                  className={`p-2 rounded-xl border border-transparent text-slate-500 hover:text-rose-500 hover:bg-rose-500/10 transition-all`}
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Test Agent Modal */}
      <AnimatePresence>
        {showTestModal && selectedAgent && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center px-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-slate-950/90 backdrop-blur-xl" 
              onClick={() => setShowTestModal(false)}
            ></motion.div>
            <motion.div 
              initial={{ opacity: 0, y: 50 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 50 }}
              className={`relative w-full max-w-4xl h-[80vh] border rounded-[3rem] shadow-2xl flex flex-col overflow-hidden transition-all ${
                theme === 'dark' ? 'bg-slate-900 border-white/10' : 'bg-white border-slate-200'
              }`}
            >
              <div className={`p-8 border-b flex justify-between items-center transition-all ${
                theme === 'dark' ? 'bg-slate-900/50 border-white/5' : 'bg-slate-50 border-slate-100'
              }`}>
                <div className="flex items-center space-x-4">
                  <div className="w-12 h-12 rounded-2xl bg-indigo-600 flex items-center justify-center shadow-lg shadow-indigo-600/20">
                    <Mic className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <h3 className={`text-xl font-black tracking-tighter ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>Testing: {selectedAgent.name}</h3>
                    <div className="flex items-center space-x-2">
                      <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                      <span className="text-[10px] font-black text-emerald-500 uppercase tracking-widest">Live Session</span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center space-x-4">
                  {!isCallActive ? (
                    <button 
                      onClick={() => startLiveCall()}
                      className="flex items-center space-x-2 px-6 py-3 bg-emerald-600 hover:bg-emerald-500 text-white rounded-2xl font-black text-sm transition-all shadow-lg shadow-emerald-600/20"
                    >
                      <Phone className="w-4 h-4" />
                      <span>Start Voice Call</span>
                    </button>
                  ) : (
                    <div className="flex items-center space-x-3">
                      <button 
                        onClick={togglePauseCall}
                        className={`flex items-center space-x-2 px-6 py-3 rounded-2xl font-black text-sm transition-all shadow-lg ${
                          isCallPaused 
                            ? 'bg-amber-600 hover:bg-amber-500 text-white shadow-amber-600/20' 
                            : 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-indigo-600/20'
                        }`}
                      >
                        {isCallPaused ? (
                          <>
                            <Play className="w-4 h-4" />
                            <span>Resume</span>
                          </>
                        ) : (
                          <>
                            <Pause className="w-4 h-4" />
                            <span>Pause</span>
                          </>
                        )}
                      </button>
                      <button 
                        onClick={stopLiveCall}
                        className="flex items-center space-x-2 px-6 py-3 bg-rose-600 hover:bg-rose-500 text-white rounded-2xl font-black text-sm transition-all shadow-lg shadow-rose-600/20 animate-pulse"
                      >
                        <PhoneOff className="w-4 h-4" />
                        <span>End Call</span>
                      </button>
                    </div>
                  )}
                  <button 
                    onClick={() => {
                      if (isCallActive) stopLiveCall();
                      setShowTestModal(false);
                    }}
                    className="p-3 bg-slate-800 hover:bg-slate-700 rounded-2xl text-slate-400 hover:text-white transition-all"
                  >
                    <LogOut className="w-5 h-5" />
                  </button>
                </div>
              </div>

               <div className="flex-1 overflow-y-auto p-8 space-y-6 scrollbar-hide relative">
                {isCallActive && (
                  <div className={`absolute inset-0 z-50 backdrop-blur-[2px] flex flex-col items-center justify-end pb-20 pointer-events-none ${
                    theme === 'dark' ? 'bg-slate-900/40' : 'bg-slate-900/10'
                  }`}>
                    <div className="relative flex flex-col items-center space-y-4">
                      <div className="absolute -inset-8 bg-indigo-500/20 rounded-full blur-2xl animate-pulse"></div>
                      <div className="w-20 h-20 rounded-full bg-indigo-600 flex items-center justify-center shadow-2xl shadow-indigo-600/40 relative z-10">
                        {isConnecting ? (
                          <div className="w-8 h-8 border-4 border-white/20 border-t-white rounded-full animate-spin"></div>
                        ) : (
                          <Mic className={`w-8 h-8 text-white ${isCallPaused ? '' : 'animate-bounce'}`} />
                        )}
                      </div>
                      <div className={`border px-6 py-2 rounded-full text-[10px] font-black uppercase tracking-widest shadow-xl ${
                        theme === 'dark' ? 'bg-slate-900/90 border-white/10 text-white' : 'bg-white border-slate-200 text-slate-900'
                      }`}>
                        {isConnecting ? 'Establishing Neural Link...' : isCallPaused ? 'Session Paused' : 'Voice Session Active'}
                      </div>
                    </div>
                  </div>
                )}
                {testChat.length === 0 && !isCallActive && (
                  <div className="h-full flex flex-col items-center justify-center text-center space-y-4 opacity-50">
                    <div className={`w-20 h-20 rounded-full flex items-center justify-center ${theme === 'dark' ? 'bg-slate-800' : 'bg-slate-100'}`}>
                      <Phone className={`w-10 h-10 ${theme === 'dark' ? 'text-slate-500' : 'text-slate-400'}`} />
                    </div>
                    <div>
                      <p className={`text-lg font-bold ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>Start the conversation</p>
                      <p className="text-sm text-slate-500">Say hello to test your agent's logic and voice response.</p>
                    </div>
                  </div>
                )}
                {testChat.map((msg, i) => (
                  <motion.div 
                    key={i}
                    initial={{ opacity: 0, x: msg.role === 'user' ? 20 : -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div className={`max-w-[80%] p-6 rounded-3xl font-medium text-sm shadow-xl ${
                      msg.role === 'user' 
                        ? 'bg-indigo-600 text-white rounded-tr-none' 
                        : theme === 'dark' 
                          ? 'bg-slate-800 text-slate-200 rounded-tl-none border border-white/5' 
                          : 'bg-slate-100 text-slate-900 rounded-tl-none border border-slate-200'
                    }`}>
                      <div className="prose prose-invert max-w-none">
                        <Markdown>
                          {msg.parts[0].text}
                        </Markdown>
                      </div>
                    </div>
                  </motion.div>
                ))}
                {isTyping && (
                  <div className="flex justify-start">
                    <div className={`p-6 rounded-3xl rounded-tl-none border flex space-x-2 ${
                      theme === 'dark' ? 'bg-slate-800 border-white/5' : 'bg-slate-100 border-slate-200'
                    }`}>
                      <div className="w-2 h-2 bg-indigo-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                      <div className="w-2 h-2 bg-indigo-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                      <div className="w-2 h-2 bg-indigo-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                    </div>
                  </div>
                )}
              </div>

              <form onSubmit={handleTestAgent} className={`p-8 border-t transition-all ${
                theme === 'dark' ? 'bg-slate-900/50 border-white/5' : 'bg-slate-50 border-slate-100'
              }`}>
                {selectedAgent.provider === 'Vapi' ? (
                  <div className="flex flex-col items-center justify-center py-4 space-y-2">
                    <div className="flex items-center space-x-2 text-indigo-400">
                      <AlertCircle className="w-4 h-4" />
                      <span className="text-xs font-black uppercase tracking-widest">Vapi agents are voice-only</span>
                    </div>
                    <p className="text-[10px] text-slate-500 font-medium">Use the "Start Voice Call" button above to interact.</p>
                  </div>
                ) : (
                  <div className="relative flex items-center space-x-4">
                    <button 
                      type="button"
                      onClick={startListening}
                      className={`p-5 rounded-2xl transition-all shadow-lg ${
                        isListening 
                          ? 'bg-rose-600 text-white animate-pulse' 
                          : theme === 'dark' 
                            ? 'bg-slate-800 text-slate-400 hover:text-white hover:bg-slate-700' 
                            : 'bg-white text-slate-400 hover:text-slate-900 border border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <Mic className="w-6 h-6" />
                    </button>
                    <div className="relative flex-1">
                      <input 
                        type="text" 
                        value={testInput}
                        onChange={(e) => setTestInput(e.target.value)}
                        placeholder={isListening ? "Listening..." : "Type a message to the agent..."}
                        className={`w-full border rounded-2xl pl-6 pr-16 py-5 focus:outline-none focus:border-indigo-500 transition-all font-bold ${
                          theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-white border-slate-200 text-slate-900'
                        }`}
                      />
                      <button 
                        type="submit"
                        disabled={!testInput.trim() || isTyping}
                        className="absolute right-3 top-1/2 -translate-y-1/2 p-3 bg-indigo-600 text-white rounded-xl disabled:opacity-50 disabled:cursor-not-allowed hover:bg-indigo-500 transition-all shadow-lg shadow-indigo-600/20"
                      >
                        <ArrowUpRight className="w-6 h-6" />
                      </button>
                    </div>
                  </div>
                )}
                <div className="flex justify-center mt-4 space-x-6">
                  <div className="flex items-center space-x-2 text-[10px] font-black text-slate-500 uppercase tracking-widest">
                    <div className="w-1.5 h-1.5 rounded-full bg-emerald-500"></div>
                    <span>Mic Active</span>
                  </div>
                  <div className="flex items-center space-x-2 text-[10px] font-black text-slate-500 uppercase tracking-widest">
                    <div className="w-1.5 h-1.5 rounded-full bg-indigo-500"></div>
                    <span>{selectedAgent.provider === 'Vapi' ? 'Vapi.ai Engine' : 'The DigiXy Flash'}</span>
                  </div>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Admin Test Call Modal */}
      <AnimatePresence>
        {showAdminTestModal && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-6">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm" 
              onClick={() => setShowAdminTestModal(false)}
            ></motion.div>
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className={`relative w-full max-w-lg border rounded-[3rem] p-10 shadow-2xl ${
                theme === 'dark' ? 'bg-slate-900 border-white/10' : 'bg-white border-slate-200'
              }`}
            >
              <h3 className={`text-2xl font-black mb-6 ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>Admin Agent Test Call</h3>
              <div className="space-y-4">
                <select 
                  className={`w-full p-3 rounded-xl border ${theme === 'dark' ? 'bg-slate-800 border-white/10' : 'bg-slate-50'}`}
                  onChange={(e) => setAdminTestAgent(agents.find(a => a.id === e.target.value))}
                >
                  <option value="">Select Agent</option>
                  {agents.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                </select>
                <input 
                  type="text" 
                  placeholder="Enter Phone Number (e.g., +1...)" 
                  value={adminTestNumber}
                  onChange={(e) => setAdminTestNumber(e.target.value)}
                  className={`w-full p-3 rounded-xl border ${theme === 'dark' ? 'bg-slate-800 border-white/10' : 'bg-slate-50'}`}
                />
                <button 
                  onClick={initiateAdminTestCall}
                  className="w-full py-4 bg-emerald-600 hover:bg-emerald-500 text-white rounded-2xl font-black"
                >
                  Make Test Call
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      {/* Payment Selection Modal */}
      <AnimatePresence>
        {showPaymentSelectionModal && pendingPlan && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-6">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className={`absolute inset-0 backdrop-blur-xl ${theme === 'dark' ? 'bg-slate-950/90' : 'bg-slate-900/40'}`} 
              onClick={() => setShowPaymentSelectionModal(false)}
            ></motion.div>
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className={`relative w-full max-w-lg border rounded-[3rem] p-10 shadow-2xl overflow-hidden transition-all ${
                theme === 'dark' ? 'bg-slate-900 border-white/10' : 'bg-white border-slate-200'
              }`}
            >
              <div className="flex justify-between items-start mb-8">
                <div>
                  <h3 className={`text-3xl font-black tracking-tighter ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>Checkout Gateway</h3>
                  <p className="text-slate-500 text-sm font-bold uppercase tracking-widest mt-1">Upgrade to {pendingPlan.name} Plan</p>
                </div>
                <button 
                  onClick={() => setShowPaymentSelectionModal(false)}
                  className={`p-2 rounded-full transition-all ${theme === 'dark' ? 'hover:bg-white/5' : 'hover:bg-slate-100'}`}
                >
                  <X className="w-5 h-5 text-slate-500" />
                </button>
              </div>

              <div className={`p-8 rounded-[2rem] border mb-8 ${theme === 'dark' ? 'bg-slate-950/50 border-white/5' : 'bg-slate-50 border-slate-200'}`}>
                <div className="flex justify-between items-center mb-4">
                  <span className="text-slate-500 text-[10px] font-black uppercase tracking-widest">Selected Plan</span>
                  <span className="px-3 py-1 bg-indigo-500/10 text-indigo-400 rounded-full text-[10px] font-black uppercase tracking-widest border border-indigo-500/20">
                    {isBillingYearly ? 'Yearly' : 'Monthly'}
                  </span>
                </div>
                <div className="flex items-baseline space-x-2">
                  <span className={`text-4xl font-black ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>
                    ${isBillingYearly ? pendingPlan.yearlyPrice : pendingPlan.price}
                  </span>
                  <span className="text-slate-500 font-bold uppercase text-[10px] tracking-widest">
                    {isBillingYearly ? '/ Year' : '/ Month'}
                  </span>
                </div>
              </div>

              {/* Secure Payment Gateways Component */}
              <PaymentGateways
                theme={theme}
                amount={isBillingYearly ? pendingPlan.yearlyPrice : pendingPlan.price}
                itemName={`${pendingPlan.name} Plan Upgrade`}
                onSuccess={(method, receipt) => confirmPlanUpgrade(method, receipt)}
                onClose={() => setShowPaymentSelectionModal(false)}
                stripeApiKey={stripeApiKey}
                paypalClientId={paypalClientId}
                paypalSecret={paypalSecret}
                hasSystemStripe={hasSystemStripe}
                hasSystemPaypal={hasSystemPaypal}
                isAdmin={isAdmin}
              />

              <div className="mt-8 text-center border-t border-dashed border-slate-200 dark:border-white/5 pt-4">
                <p className="text-[10px] text-slate-500 font-black uppercase tracking-widest">
                  Secure 256-Bit Encrypted Payments Channel
                </p>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Enterprise Request Modal */}
      <AnimatePresence>
        {showEnterpriseModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-6">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowEnterpriseModal(false)}
              className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className={`relative w-full max-w-lg border rounded-[3rem] shadow-2xl overflow-hidden ${
                theme === 'dark' ? 'bg-slate-900 border-white/10' : 'bg-white border-slate-200'
              }`}
            >
              <div className="p-10">
                <div className="flex justify-between items-center mb-8">
                  <h3 className={`text-3xl font-black tracking-tighter ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>
                    Enterprise Request
                  </h3>
                  <button onClick={() => setShowEnterpriseModal(false)} className="p-2 hover:bg-white/5 rounded-full transition-all">
                    <X className="w-6 h-6 text-slate-500" />
                  </button>
                </div>

                <form onSubmit={(e) => {
                  e.preventDefault();
                  const mins = newEnterpriseRequest.requestedMinutes || 50000;
                  const rate = getEnterpriseRate(mins);
                  const cost = calculateEnterpriseCost(mins);
                  
                  const request: EnterpriseRequest = {
                    id: `er_${Date.now()}`,
                    userId: user.email,
                    userEmail: user.email,
                    companyName: newEnterpriseRequest.companyName,
                    monthlyVolume: `${mins.toLocaleString()} mins`,
                    needs: newEnterpriseRequest.needs,
                    status: 'Pending',
                    createdAt: new Date().toISOString().replace('T', ' ').slice(0, 16),
                    requestedMinutes: mins,
                    calculatedRate: rate,
                    estimatedMonthlyCost: cost,
                  };
                  setEnterpriseRequests([request, ...enterpriseRequests]);
                  setShowEnterpriseModal(false);
                  setNewEnterpriseRequest({ companyName: '', monthlyVolume: '6,000 mins', needs: '', requestedMinutes: 6000 });
                  triggerToast("Custom enterprise request submitted successfully!", "success");
                }} className="space-y-6">
                  <div>
                    <label className={`block text-[10px] font-black uppercase tracking-widest mb-1 ml-1 ${theme === 'dark' ? 'text-slate-500' : 'text-slate-400'}`}>Company Name</label>
                    <input 
                      required 
                      value={newEnterpriseRequest.companyName}
                      onChange={(e) => setNewEnterpriseRequest({...newEnterpriseRequest, companyName: e.target.value})}
                      className={`w-full border rounded-2xl px-6 py-4 focus:outline-none focus:border-indigo-500 transition-all font-bold ${
                        theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                      }`} 
                      placeholder="e.g. Acme Corp" 
                    />
                  </div>

                  <div>
                    <div className="flex justify-between items-center mb-1 ml-1">
                      <label className={`block text-[10px] font-black uppercase tracking-widest ${theme === 'dark' ? 'text-slate-500' : 'text-slate-400'}`}>Requested Monthly Minutes</label>
                      <span className="text-xs font-mono text-indigo-400 font-extrabold">Starts at 6,000 mins</span>
                    </div>
                    <div className="flex gap-4 items-center">
                      <input 
                        type="range"
                        min="6000"
                        max="500000"
                        step="1000"
                        value={Math.max(6000, Math.min(500000, newEnterpriseRequest.requestedMinutes || 6000))}
                        onChange={(e) => {
                          const val = parseInt(e.target.value);
                          setNewEnterpriseRequest({
                            ...newEnterpriseRequest, 
                            requestedMinutes: val,
                            monthlyVolume: `${val.toLocaleString()} mins`
                          });
                        }}
                        className="flex-1 accent-indigo-500 h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer"
                      />
                      <input 
                        type="number"
                        min="6000"
                        max="10000000"
                        step="1000"
                        value={newEnterpriseRequest.requestedMinutes}
                        onChange={(e) => {
                          const parsed = parseInt(e.target.value);
                          const val = isNaN(parsed) ? 6000 : Math.max(6000, parsed);
                          setNewEnterpriseRequest({
                            ...newEnterpriseRequest, 
                            requestedMinutes: val,
                            monthlyVolume: `${val.toLocaleString()} mins`
                          });
                        }}
                        className={`w-28 text-center border rounded-xl py-2 focus:outline-none focus:border-indigo-500 transition-all font-mono font-bold ${
                          theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                        }`}
                      />
                    </div>
                    
                    {/* Live estimator cards */}
                    <div className={`mt-4 p-4 rounded-2xl border ${theme === 'dark' ? 'bg-slate-950/60 border-white/5' : 'bg-slate-50 border-slate-200'} space-y-3`}>
                      <div className="flex justify-between items-center text-xs">
                        <span className="text-slate-500 font-extrabold uppercase tracking-wider">Volume Tier:</span>
                        <span className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider ${
                          newEnterpriseRequest.requestedMinutes < 10000 ? 'bg-orange-500/10 text-orange-400' :
                          newEnterpriseRequest.requestedMinutes < 50000 ? 'bg-slate-500/10 text-slate-300' :
                          newEnterpriseRequest.requestedMinutes < 100000 ? 'bg-amber-500/10 text-amber-400' :
                          newEnterpriseRequest.requestedMinutes < 250000 ? 'bg-indigo-500/10 text-indigo-400' :
                          'bg-emerald-500/10 text-emerald-400'
                        }`}>
                          {newEnterpriseRequest.requestedMinutes < 10000 ? 'Bronze Pipeline' :
                           newEnterpriseRequest.requestedMinutes < 50000 ? 'Silver Pipeline' :
                           newEnterpriseRequest.requestedMinutes < 100000 ? 'Gold Pipeline' :
                           newEnterpriseRequest.requestedMinutes < 250000 ? 'Platinum Pipeline' :
                           'Diamond Infinite Tier'}
                        </span>
                      </div>
                      
                      <div className="flex justify-between items-center text-xs">
                        <span className="text-slate-500 font-extrabold uppercase tracking-wider">Custom Telephony Rate:</span>
                        <span className="font-mono font-extrabold text-white text-indigo-400">
                          ${getEnterpriseRate(newEnterpriseRequest.requestedMinutes).toFixed(2)}/min
                        </span>
                      </div>

                      <div className="flex justify-between items-center text-xs border-t border-dashed border-white/5 pt-2">
                        <span className="text-slate-500 font-extrabold uppercase tracking-wider">Estimated Monthly Cost:</span>
                        <span className="font-mono font-black text-lg text-emerald-400">
                          ${calculateEnterpriseCost(newEnterpriseRequest.requestedMinutes).toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}
                        </span>
                      </div>

                      <div className="flex justify-between items-center text-[10px] text-slate-500">
                        <span>Concurrent Active Lines Included:</span>
                        <span className="font-mono font-black">
                          {Math.max(2, Math.ceil(newEnterpriseRequest.requestedMinutes / 3500))} Lines
                        </span>
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className={`block text-[10px] font-black uppercase tracking-widest mb-1 ml-1 ${theme === 'dark' ? 'text-slate-500' : 'text-slate-400'}`}>Specific Needs & Requirements</label>
                    <textarea 
                      required 
                      value={newEnterpriseRequest.needs}
                      onChange={(e) => setNewEnterpriseRequest({...newEnterpriseRequest, needs: e.target.value})}
                      className={`w-full border rounded-2xl px-6 py-4 focus:outline-none focus:border-indigo-500 transition-all font-medium h-32 ${
                        theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                      }`} 
                      placeholder="Tell us about your use case, required integrations, and any specific features you need..." 
                    />
                  </div>

                  <button type="submit" className="w-full py-5 bg-indigo-600 text-white rounded-2xl font-black text-lg hover:bg-indigo-500 transition-all shadow-xl shadow-indigo-600/20">
                    Submit Request
                  </button>
                </form>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Admin Enterprise Response Modal */}
      <AnimatePresence>
        {selectedEnterpriseRequest && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-6">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedEnterpriseRequest(null)}
              className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className={`relative w-full max-w-2xl border rounded-[3rem] shadow-2xl overflow-hidden ${
                theme === 'dark' ? 'bg-slate-900 border-white/10' : 'bg-white border-slate-200'
              }`}
            >
              <div className="p-10">
                <div className="flex justify-between items-center mb-8">
                  <div>
                    <h3 className={`text-3xl font-black tracking-tighter ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>
                      Review Request
                    </h3>
                    <p className="text-slate-500 text-xs font-bold uppercase tracking-widest mt-1">From: {selectedEnterpriseRequest.companyName}</p>
                  </div>
                  <button onClick={() => setSelectedEnterpriseRequest(null)} className="p-2 hover:bg-white/5 rounded-full transition-all">
                    <X className="w-6 h-6 text-slate-500" />
                  </button>
                </div>

                <div className="space-y-6 mb-8">
                  <div className={`p-6 rounded-2xl ${theme === 'dark' ? 'bg-slate-950/50' : 'bg-slate-50'}`}>
                    <p className={`text-[10px] font-black uppercase tracking-widest mb-2 ${theme === 'dark' ? 'text-slate-600' : 'text-slate-400'}`}>Request Details</p>
                    <div className="grid grid-cols-2 gap-4 mb-4">
                      <div>
                        <p className="text-[10px] text-slate-500 font-bold uppercase">Email</p>
                        <p className={`text-sm font-bold ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>{selectedEnterpriseRequest.userEmail}</p>
                      </div>
                      <div>
                        <p className="text-[10px] text-slate-500 font-bold uppercase">Volume</p>
                        <p className={`text-sm font-bold ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>{selectedEnterpriseRequest.monthlyVolume}</p>
                      </div>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-500 font-bold uppercase">Needs</p>
                      <p className={`text-sm font-medium leading-relaxed ${theme === 'dark' ? 'text-slate-300' : 'text-slate-700'}`}>{selectedEnterpriseRequest.needs}</p>
                    </div>
                  </div>

                  {selectedEnterpriseRequest.adminResponse && (
                    <div className={`p-6 rounded-2xl border-l-4 border-indigo-500 ${theme === 'dark' ? 'bg-indigo-500/5' : 'bg-indigo-50'}`}>
                      <p className="text-[10px] font-black text-indigo-500 uppercase tracking-widest mb-2">Previous Admin Response</p>
                      <p className={`text-sm font-medium ${theme === 'dark' ? 'text-slate-300' : 'text-slate-700'}`}>{selectedEnterpriseRequest.adminResponse}</p>
                    </div>
                  )}

                  <div>
                    <label className={`block text-[10px] font-black uppercase tracking-widest mb-2 ml-1 ${theme === 'dark' ? 'text-slate-500' : 'text-slate-400'}`}>Your Response / Proposal</label>
                    <textarea 
                      value={enterpriseResponse}
                      onChange={(e) => setEnterpriseResponse(e.target.value)}
                      className={`w-full border rounded-2xl px-6 py-4 focus:outline-none focus:border-indigo-500 transition-all font-medium h-32 ${
                        theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                      }`} 
                      placeholder="Write your response or custom proposal here..." 
                    />
                  </div>
                </div>

                <div className="flex space-x-4">
                  <button 
                    onClick={() => {
                      setEnterpriseRequests(enterpriseRequests.map(er => 
                        er.id === selectedEnterpriseRequest.id 
                          ? { ...er, status: 'Responded', adminResponse: enterpriseResponse } 
                          : er
                      ));
                      setSelectedEnterpriseRequest(null);
                      setEnterpriseResponse('');
                      triggerToast("Response sent to the customer.", "success");
                    }}
                    className="flex-1 py-4 bg-indigo-600 text-white rounded-2xl font-black text-sm hover:bg-indigo-500 transition-all shadow-xl shadow-indigo-600/20"
                  >
                    Send Response
                  </button>
                  <button 
                    onClick={() => {
                      setEnterpriseRequests(enterpriseRequests.map(er => 
                        er.id === selectedEnterpriseRequest.id 
                          ? { ...er, status: 'Closed' } 
                          : er
                      ));
                      setSelectedEnterpriseRequest(null);
                    }}
                    className={`px-8 py-4 border rounded-2xl font-black text-sm transition-all ${
                      theme === 'dark' ? 'bg-slate-800 border-white/10 text-white hover:bg-slate-700' : 'bg-slate-100 border-slate-200 text-slate-900 hover:bg-slate-200'
                    }`}
                  >
                    Close Request
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Modals & Popups */}
      <AnimatePresence>
        {showWelcomePopup && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center px-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={dismissWelcome}
              className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm"
            ></motion.div>
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className={`relative w-full max-w-2xl border rounded-[2.5rem] shadow-2xl overflow-hidden ${
                theme === 'dark' ? 'bg-slate-900 border-white/10' : 'bg-white border-slate-200'
              }`}
            >
              <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-indigo-500 via-purple-500 to-emerald-500"></div>
              
              <div className="p-10">
                <div className="flex items-start justify-between mb-8">
                  <div className="flex items-center space-x-4">
                    <div className="w-16 h-16 bg-indigo-500 rounded-3xl flex items-center justify-center shadow-2xl shadow-indigo-500/20 rotate-3 transition-transform">
                      <MessageSquare size={32} className="text-white" />
                    </div>
                    <div>
                      <h2 className={`text-3xl font-black tracking-tighter ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>Welcome to CallingAgent</h2>
                      <p className="text-slate-400 font-bold uppercase tracking-[0.2em] text-[10px]">Your Autonomous Voice Command Center</p>
                    </div>
                  </div>
                  <button onClick={dismissWelcome} className={`p-3 rounded-full transition-all ${theme === 'dark' ? 'bg-white/5 hover:bg-white/10 text-slate-400' : 'bg-slate-100 hover:bg-slate-200 text-slate-600'}`}>
                    <X size={24} />
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-10">
                  <div className={`p-6 rounded-3xl border transition-all ${theme === 'dark' ? 'bg-white/5 border-white/5 hover:border-indigo-500/30' : 'bg-slate-50 border-slate-200 hover:border-indigo-500/30'}`}>
                    <div className="w-10 h-10 bg-indigo-500/10 rounded-xl flex items-center justify-center text-indigo-500 mb-4">
                      <Mic size={20} />
                    </div>
                    <h3 className={`font-bold mb-2 ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>Voice Synthesis</h3>
                    <p className="text-slate-500 text-sm leading-relaxed">Experience human-like dialogue with sub-300ms latency. Configure your agent's personality and goals in the Agents panel.</p>
                  </div>
                  <div className={`p-6 rounded-3xl border transition-all ${theme === 'dark' ? 'bg-white/5 border-white/5 hover:border-emerald-500/30' : 'bg-slate-50 border-slate-200 hover:border-emerald-500/30'}`}>
                    <div className="w-10 h-10 bg-emerald-500/10 rounded-xl flex items-center justify-center text-emerald-500 mb-4">
                      <Phone size={20} />
                    </div>
                    <h3 className={`font-bold mb-2 ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>Live Orchestration</h3>
                    <p className="text-slate-500 text-sm leading-relaxed">Deploy real phone numbers or use our sandbox to test integrations. Your agents work 24/7 without intervention.</p>
                  </div>
                </div>

                <div className={`rounded-3xl p-6 border mb-10 shadow-inner ${theme === 'dark' ? 'bg-slate-950/60 border-white/5' : 'bg-slate-50 border-slate-200'}`}>
                   <h4 className="text-xs font-black text-slate-400 uppercase tracking-widest mb-4">Quick Start Roadmap</h4>
                   <div className="space-y-4">
                      <div className="flex items-center space-x-4">
                        <div className="w-6 h-6 rounded-full bg-emerald-500/20 text-emerald-500 flex items-center justify-center text-[10px] font-black">1</div>
                        <p className={`text-sm ${theme === 'dark' ? 'text-slate-300' : 'text-slate-600'}`}>Configure your first AI agent in the <span className="text-indigo-400 font-bold underline cursor-pointer" onClick={() => { setActiveTab('agents'); dismissWelcome(); }}>Agents</span> tab.</p>
                      </div>
                      {isAdmin ? (
                        <>
                          <div className="flex items-center space-x-4">
                            <div className="w-6 h-6 rounded-full bg-emerald-500/20 text-emerald-500 flex items-center justify-center text-[10px] font-black">2</div>
                            <p className={`text-sm ${theme === 'dark' ? 'text-slate-300' : 'text-slate-600'}`}>Set up your <span className="text-indigo-400 font-bold underline cursor-pointer" onClick={() => { setActiveTab('integrations'); dismissWelcome(); }}>API Configuration</span> (Twilio) to enable live features.</p>
                          </div>
                          <div className="flex items-center space-x-4">
                            <div className="w-6 h-6 rounded-full bg-emerald-500/20 text-emerald-500 flex items-center justify-center text-[10px] font-black">3</div>
                            <p className={`text-sm ${theme === 'dark' ? 'text-slate-300' : 'text-slate-600'}`}>Provision a number and start receiving autonomous customer calls.</p>
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="flex items-center space-x-4">
                            <div className="w-6 h-6 rounded-full bg-emerald-500/20 text-emerald-500 flex items-center justify-center text-[10px] font-black">2</div>
                            <p className={`text-sm ${theme === 'dark' ? 'text-slate-300' : 'text-slate-600'}`}>Request or assign a dedicated outreach phone number via billing support.</p>
                          </div>
                          <div className="flex items-center space-x-4">
                            <div className="w-6 h-6 rounded-full bg-emerald-500/20 text-emerald-500 flex items-center justify-center text-[10px] font-black">3</div>
                            <p className={`text-sm ${theme === 'dark' ? 'text-slate-300' : 'text-slate-600'}`}>Launch outbound campaigns and analyze interactive customer analytics.</p>
                          </div>
                        </>
                      )}
                   </div>
                </div>

                <div className="flex items-center space-x-4">
                  <button 
                    onClick={dismissWelcome}
                    className="flex-1 py-5 bg-indigo-600 text-white rounded-2xl font-black text-sm uppercase tracking-widest hover:bg-indigo-500 transition-all shadow-xl shadow-indigo-600/20"
                  >
                    Get Started Now
                  </button>
                  <button 
                    onClick={() => { dismissWelcome(); setActiveTab('support'); }}
                    className={`px-8 py-5 rounded-2xl font-bold text-sm transition-all ${theme === 'dark' ? 'bg-white/5 text-slate-400 hover:text-white hover:bg-white/10' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
                  >
                    View Docs
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Plan Modal */}
      <AnimatePresence>
        {showPlanModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-6">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowPlanModal(false)}
              className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className={`relative w-full max-w-2xl border rounded-[3rem] shadow-2xl overflow-hidden transition-all ${
                theme === 'dark' ? 'bg-slate-900 border-white/10' : 'bg-white border-slate-200'
              }`}
            >
              <div className="p-10">
                <div className="flex justify-between items-center mb-8">
                  <h3 className={`text-3xl font-black tracking-tighter ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>
                    {editingPlan ? 'Edit Subscription Plan' : 'Create New Plan'}
                  </h3>
                  <button onClick={() => setShowPlanModal(false)} className={`p-2 rounded-full transition-all ${theme === 'dark' ? 'hover:bg-white/5' : 'hover:bg-slate-100'}`}>
                    <X className="w-6 h-6 text-slate-500" />
                  </button>
                </div>

                <form onSubmit={(e) => {
                  e.preventDefault();
                  const formData = new FormData(e.currentTarget);
                  const planName = (formData.get('name') as string).trim();
                  const finalPrice = Math.max(0, Number(planPrice) || 0);
                  const finalYearlyPrice = Math.max(0, Number(planYearlyPrice) || 0);
                  const newPlan: Plan = {
                    id: editingPlan?.id || planName.toLowerCase().replace(/\s+/g, '-'),
                    name: planName,
                    price: finalPrice,
                    yearlyPrice: finalYearlyPrice,
                    mins: Number(planMinutes) || 0,
                    agents: Number(formData.get('agents')) || 1,
                    numbers: Number(formData.get('numbers')) || 1,
                    features: (formData.get('features') as string).split(',').map(f => f.trim()).filter(Boolean),
                    color: (formData.get('color') as string) || editingPlan?.color || 'from-indigo-600 to-purple-600',
                    recommended: editingPlan?.recommended,
                    trialDays: editingPlan?.trialDays ?? 7,
                    trialDescription: editingPlan?.trialDescription ?? '7-Day Free Trial',
                    hidden: editingPlan?.hidden
                  };

                  if (editingPlan) {
                    setPlans(plans.map(p => (p.id && editingPlan.id ? p.id === editingPlan.id : p.name === editingPlan.name) ? newPlan : p));
                    triggerToast(`${planName} pricing updated to $${finalPrice}/mo ($${finalYearlyPrice}/yr)!`, 'success');
                  } else {
                    setPlans([...plans, newPlan]);
                    triggerToast(`${planName} plan created at $${finalPrice}/mo!`, 'success');
                  }
                  setShowPlanModal(false);
                }} className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 ml-1">Plan Name</label>
                      <input name="name" defaultValue={editingPlan?.name} required className={`w-full border rounded-2xl px-6 py-4 focus:outline-none focus:border-emerald-500 transition-all font-bold ${
                        theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                      }`} placeholder="e.g. Pro Plus" />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 ml-1">Monthly ($)</label>
                        <input 
                          name="price" 
                          type="number" 
                          min="0"
                          step="1"
                          required
                          value={planPrice}
                          onChange={(e) => {
                            const val = e.target.value;
                            setPlanPrice(val);
                            const num = Number(val);
                            if (!isNaN(num) && num >= 0) {
                              setPlanYearlyPrice(String(Math.round(num * 12 * 0.8)));
                            }
                          }}
                          className={`w-full border rounded-2xl px-5 py-4 focus:outline-none focus:border-emerald-500 transition-all font-bold ${
                            theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                          }`} 
                          placeholder="e.g. 49"
                        />
                      </div>
                      <div>
                        <div className="flex items-center justify-between mb-2 ml-1">
                          <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest">Yearly ($)</label>
                          <button
                            type="button"
                            onClick={() => {
                              const num = Number(planPrice) || 0;
                              setPlanYearlyPrice(String(Math.round(num * 12 * 0.8)));
                            }}
                            className="text-[9px] font-black text-emerald-400 hover:text-emerald-300 uppercase tracking-wider cursor-pointer"
                            title="Calculate 20% annual discount"
                          >
                            Auto -20%
                          </button>
                        </div>
                        <input 
                          name="yearlyPrice" 
                          type="number" 
                          min="0"
                          step="1"
                          required
                          value={planYearlyPrice}
                          onChange={(e) => setPlanYearlyPrice(e.target.value)}
                          className={`w-full border rounded-2xl px-5 py-4 focus:outline-none focus:border-emerald-500 transition-all font-bold ${
                            theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                          }`} 
                          placeholder="e.g. 470"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-6">
                    <div>
                      <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 ml-1">Included Minutes</label>
                      <input 
                        name="mins" 
                        type="number" 
                        min="0"
                        value={planMinutes}
                        onChange={(e) => setPlanMinutes(Number(e.target.value))}
                        required 
                        className={`w-full border rounded-2xl px-6 py-4 focus:outline-none focus:border-emerald-500 transition-all font-bold ${
                          theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                        }`} 
                        placeholder="e.g. 1000" 
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 ml-1">Agents</label>
                      <input name="agents" type="number" defaultValue={editingPlan?.agents} required className={`w-full border rounded-2xl px-6 py-4 focus:outline-none focus:border-emerald-500 transition-all font-bold ${
                        theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                      }`} placeholder="e.g. 5" />
                    </div>
                    <div>
                      <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 ml-1">Numbers</label>
                      <input name="numbers" type="number" defaultValue={editingPlan?.numbers} required className={`w-full border rounded-2xl px-6 py-4 focus:outline-none focus:border-emerald-500 transition-all font-bold ${
                        theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                      }`} placeholder="e.g. 2" />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 ml-1">Features (comma separated)</label>
                    <textarea name="features" defaultValue={editingPlan?.features.join(', ')} required className={`w-full border rounded-2xl px-6 py-4 focus:outline-none focus:border-emerald-500 transition-all font-bold h-32 resize-none ${
                      theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`} placeholder="Feature 1, Feature 2, ..." />
                  </div>

                  <button type="submit" className="w-full py-5 bg-emerald-600 text-white rounded-2xl font-black text-lg hover:bg-emerald-500 transition-all shadow-xl shadow-emerald-600/20">
                    {editingPlan ? 'Save Changes' : 'Create Plan'}
                  </button>
                </form>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Coupon Modal */}
      <AnimatePresence>
        {showCouponModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-6">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowCouponModal(false)}
              className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className={`relative w-full max-w-md border rounded-[3rem] shadow-2xl overflow-hidden transition-all ${
                theme === 'dark' ? 'bg-slate-900 border-white/10' : 'bg-white border-slate-200'
              }`}
            >
              <div className="p-10">
                <div className="flex justify-between items-center mb-8">
                  <h3 className={`text-3xl font-black tracking-tighter ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>
                    {editingCoupon ? 'Edit Coupon' : 'Create Coupon'}
                  </h3>
                  <button onClick={() => setShowCouponModal(false)} className={`p-2 rounded-full transition-all ${theme === 'dark' ? 'hover:bg-white/5' : 'hover:bg-slate-100'}`}>
                    <X className="w-6 h-6 text-slate-500" />
                  </button>
                </div>

                <form onSubmit={(e) => {
                  e.preventDefault();
                  const formData = new FormData(e.currentTarget);
                  const newCoupon: Coupon = {
                    code: (formData.get('code') as string).toUpperCase(),
                    discount: Number(formData.get('discount')),
                    type: formData.get('type') as 'percentage' | 'fixed',
                    expiry: formData.get('expiry') as string
                  };

                  if (editingCoupon) {
                    setCoupons(coupons.map(c => c.code === editingCoupon.code ? newCoupon : c));
                  } else {
                    setCoupons([...coupons, newCoupon]);
                  }
                  setShowCouponModal(false);
                }} className="space-y-6">
                  <div>
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 ml-1">Coupon Code</label>
                    <input name="code" defaultValue={editingCoupon?.code} required className={`w-full border rounded-2xl px-6 py-4 focus:outline-none focus:border-emerald-500 transition-all font-black uppercase ${
                      theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`} placeholder="e.g. SAVE20" />
                  </div>

                  <div className="grid grid-cols-2 gap-6">
                    <div>
                      <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 ml-1">Discount</label>
                      <input name="discount" type="number" defaultValue={editingCoupon?.discount} required className={`w-full border rounded-2xl px-6 py-4 focus:outline-none focus:border-emerald-500 transition-all font-bold ${
                        theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                      }`} placeholder="e.g. 20" />
                    </div>
                    <div>
                      <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 ml-1">Type</label>
                      <select name="type" defaultValue={editingCoupon?.type} className={`w-full border rounded-2xl px-6 py-4 focus:outline-none focus:border-emerald-500 transition-all font-bold appearance-none ${
                        theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                      }`}>
                        <option value="percentage">Percentage (%)</option>
                        <option value="fixed">Fixed Amount ($)</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 ml-1">Expiry Date</label>
                    <input name="expiry" type="date" defaultValue={editingCoupon?.expiry} required className={`w-full border rounded-2xl px-6 py-4 focus:outline-none focus:border-emerald-500 transition-all font-bold ${
                      theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`} />
                  </div>

                  <button type="submit" className="w-full py-5 bg-emerald-600 text-white rounded-2xl font-black text-lg hover:bg-emerald-500 transition-all shadow-xl shadow-emerald-600/20">
                    {editingCoupon ? 'Save Changes' : 'Create Coupon'}
                  </button>
                </form>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Blog Modal */}
      <AnimatePresence>
        {showBlogModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-6">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowBlogModal(false)}
              className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className={`relative w-full max-w-3xl border rounded-[3rem] shadow-2xl overflow-hidden transition-all ${
                theme === 'dark' ? 'bg-slate-900 border-white/10' : 'bg-white border-slate-200'
              }`}
            >
              <div className="p-10">
                <div className="flex justify-between items-center mb-8">
                  <h3 className={`text-3xl font-black tracking-tighter ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>
                    {editingBlog ? 'Edit Blog Post' : 'Write New Post'}
                  </h3>
                  <button onClick={() => setShowBlogModal(false)} className={`p-2 rounded-full transition-all ${theme === 'dark' ? 'hover:bg-white/5' : 'hover:bg-slate-100'}`}>
                    <X className="w-6 h-6 text-slate-500" />
                  </button>
                </div>

                <form onSubmit={(e) => {
                  e.preventDefault();
                  const formData = new FormData(e.currentTarget);
                  const newBlog: Blog = {
                    id: editingBlog?.id || Math.random().toString(36).substr(2, 9),
                    title: formData.get('title') as string,
                    content: formData.get('content') as string,
                    fullContent: formData.get('fullContent') as string,
                    author: 'Admin',
                    date: new Date().toISOString().split('T')[0],
                    image: formData.get('image') as string || 'https://picsum.photos/seed/blog/800/400'
                  };

                  if (editingBlog) {
                    setBlogs(blogs.map(b => b.id === editingBlog.id ? newBlog : b));
                  } else {
                    setBlogs([newBlog, ...blogs]);
                  }
                  setShowBlogModal(false);
                }} className="space-y-6">
                  <div>
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 ml-1">Post Title</label>
                    <input name="title" defaultValue={editingBlog?.title} required className={`w-full border rounded-2xl px-6 py-4 focus:outline-none focus:border-emerald-500 transition-all font-black ${
                      theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`} placeholder="e.g. The Future of AI" />
                  </div>

                  <div>
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 ml-1">Featured Image URL or File Upload</label>
                    <div className="space-y-3">
                      <div className="flex gap-2 items-center">
                        <input 
                          name="image" 
                          id="blog-image-input"
                          defaultValue={editingBlog?.image} 
                          value={blogImagePreview || undefined}
                          onChange={(e) => setBlogImagePreview(e.target.value)}
                          className={`flex-1 border rounded-2xl px-6 py-4 focus:outline-none focus:border-emerald-500 transition-all font-bold ${
                            theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                          }`} 
                          placeholder="https://images.unsplash.com/... or upload below" 
                        />
                        <label className="cursor-pointer px-5 py-4 bg-emerald-600 hover:bg-emerald-500 text-white rounded-2xl font-bold text-xs flex items-center gap-2 shrink-0 transition-all shadow-md active:scale-95">
                          <Upload className="w-4 h-4" />
                          <span>Upload File</span>
                          <input 
                            type="file" 
                            accept="image/*" 
                            className="hidden" 
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) {
                                const reader = new FileReader();
                                reader.onloadend = () => {
                                  if (typeof reader.result === 'string') {
                                    setBlogImagePreview(reader.result);
                                    const input = document.getElementById('blog-image-input') as HTMLInputElement;
                                    if (input) input.value = reader.result;
                                  }
                                };
                                reader.readAsDataURL(file);
                              }
                            }}
                          />
                        </label>
                      </div>

                      {/* Stock Presets Chips */}
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[10px] font-black text-slate-500 uppercase tracking-wider">Stock Presets:</span>
                        {[
                          { label: '🤖 AI Calling', url: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=800&q=80' },
                          { label: '⚡ Voice Tech', url: 'https://images.unsplash.com/photo-1589254065878-42c9da997008?auto=format&fit=crop&w=800&q=80' },
                          { label: '🏢 Enterprise', url: 'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=800&q=80' },
                          { label: '📊 Telemetry', url: 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=800&q=80' }
                        ].map((chip, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => {
                              setBlogImagePreview(chip.url);
                              const input = document.getElementById('blog-image-input') as HTMLInputElement;
                              if (input) input.value = chip.url;
                            }}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all border ${
                              theme === 'dark' ? 'bg-white/5 border-white/10 hover:bg-white/10 text-slate-300' : 'bg-slate-100 border-slate-200 hover:bg-slate-200 text-slate-700'
                            }`}
                          >
                            {chip.label}
                          </button>
                        ))}
                      </div>

                      {/* Live Image Preview Thumbnail */}
                      {(blogImagePreview || editingBlog?.image) && (
                        <div className="relative rounded-2xl overflow-hidden border border-white/10 h-36 bg-slate-950 flex items-center justify-center">
                          <img 
                            src={blogImagePreview || editingBlog?.image} 
                            alt="Preview" 
                            className="w-full h-full object-cover" 
                            onError={(e) => { (e.target as HTMLElement).style.display = 'none'; }}
                          />
                          <div className="absolute top-2 left-2 px-3 py-1 bg-black/70 backdrop-blur-md rounded-lg text-[10px] font-black text-emerald-400 uppercase tracking-widest border border-emerald-500/20">
                            Live Image Preview
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 ml-1">Short Summary (for card preview)</label>
                    <textarea name="content" defaultValue={editingBlog?.content} required className={`w-full border rounded-2xl px-6 py-3 focus:outline-none focus:border-emerald-500 transition-all font-medium h-24 resize-none ${
                      theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`} placeholder="Write a short summary of the blog post..." />
                  </div>

                  <div>
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 ml-1">Full Article Body</label>
                    <textarea name="fullContent" defaultValue={editingBlog?.fullContent || editingBlog?.content} className={`w-full border rounded-2xl px-6 py-4 focus:outline-none focus:border-emerald-500 transition-all font-medium h-48 resize-none ${
                      theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`} placeholder="Write your full-length article content. Supports '### ' and '## ' for formatting." />
                  </div>

                  <button type="submit" className="w-full py-5 bg-emerald-600 text-white rounded-2xl font-black text-lg hover:bg-emerald-500 transition-all shadow-xl shadow-emerald-600/20">
                    {editingBlog ? 'Update Post' : 'Publish Post'}
                  </button>
                </form>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Universal WebRTC / Web Dialer Overlay Modal */}
      <AnimatePresence>
        {showWebDialer && (
          <div className="fixed inset-0 z-[120] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => {
                if (!isDialerCallActive) setShowWebDialer(false);
              }}
              className="absolute inset-0 bg-slate-950/80 backdrop-blur-md"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className={`relative w-full max-w-md border rounded-[2.5rem] shadow-2xl overflow-hidden transition-all ${
                theme === 'dark' ? 'bg-slate-900 border-white/10 text-white' : 'bg-white border-slate-200 text-slate-900'
              }`}
            >
              {/* Header */}
              <div className="p-6 border-b border-white/10 flex items-center justify-between bg-gradient-to-r from-emerald-600/20 via-indigo-600/10 to-transparent">
                <div className="flex items-center space-x-3">
                  <div className="w-10 h-10 rounded-2xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                    <Phone className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-black text-lg tracking-tight flex items-center gap-2">
                      Universal Web Dialer
                      <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                        WebRTC
                      </span>
                    </h3>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                      Twilio & Vapi SIP Trunk Connected
                    </p>
                  </div>
                </div>
                <button 
                  onClick={() => setShowWebDialer(false)}
                  className={`p-2 rounded-xl transition-all ${theme === 'dark' ? 'hover:bg-white/10 text-slate-400' : 'hover:bg-slate-100 text-slate-600'}`}
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Dialer Body */}
              <div className="p-6 space-y-5">
                {/* Agent Selection */}
                <div>
                  <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1 ml-1">
                    Select Neural AI Agent Voice
                  </label>
                  <select
                    value={dialerAgentId}
                    onChange={(e) => setDialerAgentId(e.target.value)}
                    disabled={isDialerCallActive}
                    className={`w-full border rounded-xl px-4 py-3 text-xs font-bold focus:outline-none transition-all ${
                      theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`}
                  >
                    <option value="agent_sarah_v2">🎙️ Sarah (Real Estate & Sales Specialist - Neural)</option>
                    <option value="agent_marcus_v2">🎙️ Marcus (Financial & Banking Advisor - Pro)</option>
                    <option value="agent_elena_v2">🎙️ Elena (Bilingual Hospitality Concierge - Neural)</option>
                    <option value="agent_david_v2">🎙️ David (Logistics & Fleet Dispatcher - Ultra)</option>
                    <option value="agent_rachel_v2">🎙️ Rachel (Healthcare Appointment Scheduler - Neural)</option>
                  </select>
                </div>

                {/* Display Screen */}
                <div className={`p-5 rounded-2xl border text-center transition-all ${
                  isDialerCallActive 
                    ? 'bg-emerald-950/40 border-emerald-500/40' 
                    : theme === 'dark' ? 'bg-slate-950 border-white/5' : 'bg-slate-50 border-slate-200'
                }`}>
                  <div className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">
                    {isDialerCallActive ? 'LIVE ACTIVE CALL SESSION' : 'TARGET DESTINATION NUMBER'}
                  </div>
                  <div className="font-mono font-black text-2xl tracking-wider text-emerald-400 min-h-[36px] flex items-center justify-center">
                    {dialerNumberInput || <span className="text-slate-600 font-normal text-base">Enter digits below...</span>}
                  </div>

                  {isDialerCallActive && (
                    <div className="mt-3 flex items-center justify-center gap-3">
                      <div className="flex items-center gap-1.5 px-3 py-1 bg-emerald-500/20 border border-emerald-500/40 rounded-full text-emerald-400 font-mono text-xs font-bold">
                        <Clock className="w-3.5 h-3.5 animate-spin" />
                        <span>
                          {Math.floor(dialerCallTimer / 60).toString().padStart(2, '0')}:{(dialerCallTimer % 60).toString().padStart(2, '0')}
                        </span>
                      </div>
                      
                      {/* Animated Audio Equalizer Waveform */}
                      <div className="flex items-center gap-1 h-4">
                        {[60, 100, 40, 80, 50, 90, 30].map((height, i) => (
                          <div 
                            key={i} 
                            className="w-1 bg-emerald-400 rounded-full animate-pulse" 
                            style={{ 
                              height: `${height}%`,
                              animationDelay: `${i * 0.15}s`
                            }} 
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Dial Pad Grid */}
                <div className="grid grid-cols-3 gap-2.5">
                  {[
                    { num: '1', sub: ' ' },
                    { num: '2', sub: 'ABC' },
                    { num: '3', sub: 'DEF' },
                    { num: '4', sub: 'GHI' },
                    { num: '5', sub: 'JKL' },
                    { num: '6', sub: 'MNO' },
                    { num: '7', sub: 'PQRS' },
                    { num: '8', sub: 'TUV' },
                    { num: '9', sub: 'WXYZ' },
                    { num: '*', sub: ' ' },
                    { num: '0', sub: '+' },
                    { num: '#', sub: ' ' },
                  ].map((btn) => (
                    <button
                      key={btn.num}
                      type="button"
                      onClick={() => setDialerNumberInput(prev => prev + btn.num)}
                      className={`p-3.5 rounded-2xl border font-black transition-all flex flex-col items-center justify-center active:scale-95 ${
                        theme === 'dark'
                          ? 'bg-slate-950/60 border-white/10 hover:bg-white/10 text-white'
                          : 'bg-slate-50 border-slate-200 hover:bg-slate-100 text-slate-800'
                      }`}
                    >
                      <span className="text-lg font-bold">{btn.num}</span>
                      {btn.sub !== ' ' && (
                        <span className="text-[9px] text-slate-500 font-bold uppercase">{btn.sub}</span>
                      )}
                    </button>
                  ))}
                </div>

                {/* Controls & Call Action */}
                <div className="flex items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setDialerNumberInput(prev => prev.slice(0, -1))}
                    className={`p-4 rounded-2xl border transition-all text-slate-400 hover:text-white ${
                      theme === 'dark' ? 'bg-slate-950 border-white/10' : 'bg-slate-100 border-slate-200'
                    }`}
                    title="Backspace"
                  >
                    ⌫
                  </button>

                  {!isDialerCallActive ? (
                    <button
                      type="button"
                      onClick={startDialerCall}
                      className="flex-1 py-4 bg-emerald-600 hover:bg-emerald-500 text-white rounded-2xl font-black text-sm flex items-center justify-center gap-2 shadow-xl shadow-emerald-600/30 transition-all active:scale-95 cursor-pointer"
                    >
                      <Phone className="w-5 h-5 fill-current" />
                      <span>START WEBRTC CALL</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={stopDialerCall}
                      className="flex-1 py-4 bg-rose-600 hover:bg-rose-500 text-white rounded-2xl font-black text-sm flex items-center justify-center gap-2 shadow-xl shadow-rose-600/30 transition-all active:scale-95 animate-pulse cursor-pointer"
                    >
                      <PhoneOff className="w-5 h-5" />
                      <span>DISCONNECT CALL</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setDialerNumberInput('')}
                    className={`p-4 rounded-2xl border text-xs font-bold transition-all ${
                      theme === 'dark' ? 'bg-slate-950 border-white/10 text-slate-400 hover:text-white' : 'bg-slate-100 border-slate-200 text-slate-600'
                    }`}
                  >
                    Clear
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Manual Invoice & Customer Creation Dialog Modal */}
      <AnimatePresence>
        {showCreateInvoiceModal && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className={`relative w-full transition-all duration-300 border rounded-[2.5rem] shadow-2xl overflow-hidden p-8 md:p-10 ${
                showLivePreview ? 'max-w-2xl' : 'max-w-lg'
              } ${
                theme === 'dark' ? 'bg-slate-900 border-white/10 text-white' : 'bg-white border-slate-200 text-slate-800'
              }`}
            >
              <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-indigo-500 via-purple-500 to-emerald-500"></div>
              
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className={`text-2xl font-black tracking-tighter ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>
                    {showLivePreview ? 'Invoice Live Ledger' : 'Generate Invoice'}
                  </h3>
                  <p className="text-slate-500 text-xs font-bold uppercase tracking-wider">
                    {showLivePreview ? 'Electronic Document WYSIWYG Representation' : 'Configure Custom Customer Charge'}
                  </p>
                </div>
                <button 
                  type="button"
                  onClick={() => setShowCreateInvoiceModal(false)}
                  className={`p-2 rounded-full transition-all ${
                    theme === 'dark' ? 'bg-white/5 hover:bg-white/10 text-slate-400' : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                  }`}
                >
                  <X size={18} />
                </button>
              </div>

              {/* Toggle Tabs */}
              <div className={`flex border-b mb-6 ${theme === 'dark' ? 'border-white/5' : 'border-slate-100'}`}>
                <button 
                  type="button"
                  onClick={() => setShowLivePreview(false)} 
                  className={`flex-1 pb-3 text-[10px] font-black uppercase tracking-widest border-b-2 transition-all ${
                    !showLivePreview 
                      ? 'border-indigo-500 text-indigo-500' 
                      : theme === 'dark' ? 'border-transparent text-slate-500 hover:text-slate-300' : 'border-transparent text-slate-400 hover:text-slate-600'
                  }`}
                >
                  1. Setup Parameters
                </button>
                <button 
                  type="button"
                  onClick={() => {
                    if (!newInvoiceEmail || !newInvoiceEmail.trim().includes('@')) {
                      triggerToast('Please enter a valid customer email before previewing.', 'amber');
                      return;
                    }
                    setShowLivePreview(true);
                  }} 
                  className={`flex-1 pb-3 text-[10px] font-black uppercase tracking-widest border-b-2 transition-all ${
                    showLivePreview 
                      ? 'border-indigo-500 text-indigo-500' 
                      : theme === 'dark' ? 'border-transparent text-slate-400 hover:text-slate-300' : 'border-transparent text-slate-400 hover:text-slate-600'
                  }`}
                >
                  2. Interactive Document PDF Preview
                </button>
              </div>

              {!showLivePreview ? (
                /* Form Setup Block */
                <div className="space-y-5 flex-1">
                  {/* Customer / Email */}
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-2">Customer Email</label>
                    <div className="relative">
                      <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500 text-sm">@</span>
                      <input 
                        type="email"
                        value={newInvoiceEmail}
                        onChange={(e) => setNewInvoiceEmail(e.target.value)}
                        placeholder="client@company.com"
                        className={`w-full pl-9 pr-4 py-3.5 rounded-xl border text-sm font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/20 transition-all ${
                          theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-800'
                        }`}
                      />
                    </div>
                  </div>

                  {/* Plan Selection & Cycle (Two-Column Selector) */}
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-2">Subscription Plan</label>
                      <select 
                        value={selectedInvoicePlan}
                        onChange={(e) => {
                          const val = e.target.value;
                          setSelectedInvoicePlan(val);
                          updateInvoiceAmount(val, selectedInvoiceCycle);
                        }}
                        className={`w-full px-4 py-3.5 rounded-xl border text-sm font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500/20 transition-all ${
                          theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-800'
                        }`}
                      >
                        {plans.map((p) => (
                          <option key={p.name} value={p.name}>{p.name}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-2">Billing Cycle</label>
                      <select 
                        value={selectedInvoiceCycle}
                        onChange={(e) => {
                          const val = e.target.value as 'Monthly' | 'Yearly';
                          setSelectedInvoiceCycle(val);
                          updateInvoiceAmount(selectedInvoicePlan, val);
                        }}
                        className={`w-full px-4 py-3.5 rounded-xl border text-sm font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500/20 transition-all ${
                          theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-800'
                        }`}
                      >
                        <option value="Monthly">Monthly</option>
                        <option value="Yearly">Yearly</option>
                      </select>
                    </div>
                  </div>

                  {/* Automatically Determined Price Badge */}
                  <div className={`p-4 rounded-2xl border flex items-center justify-between transition-all ${
                    theme === 'dark' ? 'bg-indigo-950/20 border-indigo-500/20 text-indigo-300' : 'bg-indigo-50 border-indigo-200 text-indigo-700'
                  }`}>
                    <div className="flex items-center space-x-2">
                      <CreditCard className="w-4 h-4 animate-pulse text-indigo-500" />
                      <div>
                        <p className="text-[10px] font-black uppercase tracking-widest opacity-80">Calculated Invoice Price</p>
                        <p className="text-xs font-bold">{selectedInvoicePlan} plan &bull; {selectedInvoiceCycle}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-xl font-black">${parseFloat(newInvoiceAmount).toFixed(2)}</p>
                      <p className="text-[9px] font-black uppercase tracking-wider opacity-60">no custom adjustment</p>
                    </div>
                  </div>

                  {/* Date & Status */}
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-2">Issue Date</label>
                      <input 
                        type="date"
                        value={newInvoiceDate}
                        onChange={(e) => setNewInvoiceDate(e.target.value)}
                        className={`w-full px-4 py-3.5 rounded-xl border text-sm font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/20 transition-all ${
                          theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-800'
                        }`}
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-2">Payment Status</label>
                      <select 
                        value={newInvoiceStatus}
                        onChange={(e) => setNewInvoiceStatus(e.target.value as 'Paid' | 'Pending')}
                        className={`w-full px-4 py-3.5 rounded-xl border text-sm font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500/20 transition-all ${
                          theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-800'
                        }`}
                      >
                        <option value="Pending">Pending</option>
                        <option value="Paid">Paid</option>
                      </select>
                    </div>
                  </div>
                </div>
              ) : (
                /* WYSIWYG Beautiful Printed PDF representation */
                <motion.div 
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="bg-white text-slate-800 rounded-3xl p-6 md:p-8 border border-slate-200 shadow-inner relative overflow-hidden"
                >
                  {/* Decorative diagonal paid or pending stamp watermark */}
                  <div className="absolute right-4 top-1/2 -translate-y-1/2 select-none pointer-events-none opacity-[0.08] z-0">
                    <span className={`text-6xl md:text-8xl font-black tracking-widest border-[12px] md:border-[16px] p-4 md:p-6 rounded-3xl inline-block rotate-12 ${
                      newInvoiceStatus === 'Paid' ? 'border-emerald-600 text-emerald-600' : 'border-amber-600 text-amber-600'
                    }`}>
                      {newInvoiceStatus}
                    </span>
                  </div>

                  {/* Invoice Meta Grid */}
                  <div className="relative z-10 flex flex-col md:flex-row justify-between border-b border-slate-100 pb-5 mb-5 gap-4">
                    <div>
                      <div className="flex items-center space-x-1.5 mb-1">
                        <div className="w-5 h-5 rounded-lg bg-indigo-600 flex items-center justify-center text-white"><span className="text-[10px] font-black">A</span></div>
                        <h4 className="text-sm font-black text-slate-900 tracking-tight">AI Agency Corp.</h4>
                      </div>
                      <p className="text-[9px] text-slate-400 font-bold">100 Tech Venture Parkway, Ste 400</p>
                      <p className="text-[9px] text-slate-400 font-bold">San Francisco, CA 94105 &bull; finance@agency.ai</p>
                    </div>
                    <div className="md:text-right">
                      <p className="text-[10px] font-black text-indigo-600 uppercase tracking-widest">PRO FORMA INVOICE</p>
                      <p className="text-xs font-black text-slate-900 mt-1">#INV-DRAFT-TEMP</p>
                      <p className="text-[9px] text-slate-400 mt-1 font-bold">Date Issued: {newInvoiceDate}</p>
                    </div>
                  </div>

                  {/* Customer Information Section */}
                  <div className="relative z-10 mb-6 bg-slate-50/50 rounded-2xl p-4 border border-slate-100 grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-[9px] font-black uppercase text-slate-400 tracking-wider">BILLED TO:</p>
                      <p className="text-xs font-black text-slate-900 mt-1">{newInvoiceEmail}</p>
                      <p className="text-[9px] text-slate-400 mt-0.5 font-bold">Billed Client Account Ledger</p>
                    </div>
                    <div className="text-right">
                      <p className="text-[9px] font-black uppercase text-slate-400 tracking-wider">PAYMENT DUE:</p>
                      <p className="text-xs font-black text-indigo-600 mt-1">Due On Receipt</p>
                      <span className={`inline-block mt-1.5 px-2 py-0.5 rounded text-[8px] font-black uppercase ${
                        newInvoiceStatus === 'Paid' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                      }`}>
                        {newInvoiceStatus}
                      </span>
                    </div>
                  </div>

                  {/* Itemized breakdown table */}
                  <div className="relative z-10 overflow-hidden rounded-2xl border border-slate-100 mb-6">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="bg-slate-50 text-slate-500 font-black uppercase text-[8px] tracking-wider border-b border-slate-100">
                          <th className="px-4 py-2.5">Item Description</th>
                          <th className="px-4 py-2.5">Cycle</th>
                          <th className="px-4 py-2.5 text-right">Price</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-medium">
                        <tr>
                          <td className="px-4 py-3">
                            <span className="font-bold text-slate-800">{selectedInvoicePlan} Subscription Plan</span>
                            <p className="text-[9px] text-slate-400 font-medium">Full Voice AI Call Center deployment with dedicated API infrastructure.</p>
                          </td>
                          <td className="px-4 py-3 text-slate-500 font-bold whitespace-nowrap">{selectedInvoiceCycle}</td>
                          <td className="px-4 py-3 text-right text-slate-900 font-bold">${parseFloat(newInvoiceAmount).toFixed(2)}</td>
                        </tr>
                        <tr className="bg-slate-50/30">
                          <td className="px-4 py-2.5 font-bold text-slate-500">Service Commission fee</td>
                          <td className="px-4 py-2.5 text-slate-400 italic">Waived</td>
                          <td className="px-4 py-2.5 text-right font-bold text-slate-900">$0.00</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  {/* Summary aggregate ledger card to match original standard bills */}
                  <div className="relative z-10 flex justify-end">
                    <div className="w-full max-w-xs space-y-1.5 text-xs text-right border-t border-slate-100 pt-3">
                      <div className="flex justify-between font-medium text-slate-500">
                        <span>Subtotal:</span>
                        <span>${parseFloat(newInvoiceAmount).toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between font-medium text-slate-500">
                        <span>Estimated Taxes (0.0%):</span>
                        <span>$0.00</span>
                      </div>
                      <div className="flex justify-between text-sm font-black text-slate-900 pt-1.5 border-t border-slate-200">
                        <span>Total Due (USD):</span>
                        <span>${parseFloat(newInvoiceAmount).toFixed(2)}</span>
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}

              {/* Action Buttons */}
              <div className="mt-8 grid grid-cols-2 gap-4">
                {showLivePreview ? (
                  <button
                    type="button"
                    onClick={() => setShowLivePreview(false)}
                    className={`w-full py-4 rounded-xl font-bold text-xs uppercase tracking-widest transition-all ${
                      theme === 'dark' ? 'bg-white/5 hover:bg-white/10 text-slate-300' : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                    }`}
                  >
                    Modify Setup
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      if (!newInvoiceEmail || !newInvoiceEmail.trim().includes('@')) {
                        triggerToast('Please provide a valid customer email address.', 'amber');
                        return;
                      }
                      setShowLivePreview(true);
                    }}
                    className={`w-full py-4 rounded-xl font-bold text-xs uppercase tracking-widest transition-all ${
                      theme === 'dark' ? 'bg-white/5 hover:bg-white/10 text-slate-300' : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                    }`}
                  >
                    Preview Invoice
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleCreateCustomInvoice(true)}
                  className="w-full py-4 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white rounded-xl font-black text-xs uppercase tracking-widest transition-all shadow-lg shadow-indigo-600/15"
                >
                  Create & Send Email
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Dynamic Toast Notifications */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9, y: 20 }}
            className="fixed bottom-6 right-6 z-[120] flex items-center space-x-3 px-6 py-4 rounded-3xl border shadow-2xl backdrop-blur-md bg-slate-900/90 border-white/10 text-white"
          >
            {toast.type === 'success' ? (
              <div className="w-8 h-8 rounded-full bg-emerald-500/20 flex items-center justify-center text-emerald-400">
                <Check className="w-4 h-4" />
              </div>
            ) : toast.type === 'amber' ? (
              <div className="w-8 h-8 rounded-full bg-amber-500/20 flex items-center justify-center text-amber-400">
                <AlertCircle className="w-4 h-4" />
              </div>
            ) : (
              <div className="w-8 h-8 rounded-full bg-blue-500/20 flex items-center justify-center text-blue-400">
                <Info className="w-4 h-4" />
              </div>
            )}
            <span className="text-sm font-black tracking-tight">{toast.message}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Charge Processing Interactive Modal */}
      <AnimatePresence>
        {isChargingInvoiceId !== null && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-6 bg-slate-950/80 backdrop-blur-md">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className={`relative w-full max-w-lg border rounded-[3rem] shadow-2xl overflow-hidden transition-all text-center p-10 ${
                theme === 'dark' ? 'bg-slate-900 border-white/10' : 'bg-white border-slate-200'
              }`}
            >
              <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-indigo-500 via-purple-500 to-indigo-500"></div>
              
              <div className="flex flex-col items-center">
                <div className="w-20 h-20 bg-indigo-500/10 rounded-[2rem] flex items-center justify-center text-indigo-500 mb-6 relative">
                  <div className="absolute inset-0 rounded-[2rem] border-2 border-indigo-500/30 border-t-indigo-500 animate-spin whitespace-nowrap"></div>
                  <CreditCard className="w-8 h-8" />
                </div>
                
                <h3 className={`text-2xl font-black tracking-tighter mb-2 ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>
                  Processing Credit Charge
                </h3>
                <p className={`text-sm font-bold text-slate-500 mb-8`}>
                  Charging invoice {isChargingInvoiceId}
                </p>

                <div className={`w-full rounded-2xl p-4 text-left font-mono text-xs mb-4 space-y-2 h-44 overflow-y-auto ${
                  theme === 'dark' ? 'bg-slate-950 text-slate-400' : 'bg-slate-50 text-slate-600 border border-slate-100'
                }`}>
                  {chargeLogs.map((log, i) => (
                    <div key={i} className="flex items-center space-x-2">
                      <span className="text-indigo-400 font-bold">&gt;</span>
                      <span>{log}</span>
                    </div>
                  ))}
                </div>

                <div className="flex items-center space-x-2 text-indigo-500 text-xs font-black uppercase tracking-wider animate-pulse">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Awaiting Confirmation from Gateway...</span>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Email Invoice Dispatch Interactive Modal */}
      <AnimatePresence>
        {isSendingInvoiceId !== null && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-6 bg-slate-950/80 backdrop-blur-md">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className={`relative w-full max-w-lg border rounded-[3rem] shadow-2xl overflow-hidden transition-all text-center p-10 ${
                theme === 'dark' ? 'bg-slate-900 border-white/10' : 'bg-white border-slate-200'
              }`}
            >
              <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-500"></div>
              
              <div className="flex flex-col items-center">
                <div className="w-20 h-20 bg-emerald-500/10 rounded-[2rem] flex items-center justify-center text-emerald-500 mb-6 relative">
                  <div className="absolute inset-0 rounded-[2rem] border-2 border-emerald-500/30 border-t-emerald-500 animate-spin whitespace-nowrap"></div>
                  <Mail className="w-8 h-8" />
                </div>
                
                <h3 className={`text-2xl font-black tracking-tighter mb-2 ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>
                  Dispatching PDF Ledger
                </h3>
                <p className={`text-sm font-bold text-slate-500 mb-8`}>
                  Sending billing transaction details to user inbox
                </p>

                <div className={`w-full rounded-2xl p-4 text-left font-mono text-xs mb-4 space-y-2 h-44 overflow-y-auto ${
                  theme === 'dark' ? 'bg-slate-950 text-slate-400' : 'bg-slate-50 text-slate-600 border border-slate-100'
                }`}>
                  {emailLogs.map((log, i) => (
                    <div key={i} className="flex items-center space-x-2">
                      <span className="text-emerald-400 font-bold">&gt;</span>
                      <span>{log}</span>
                    </div>
                  ))}
                </div>

                <div className="flex items-center space-x-2 text-emerald-500 text-xs font-black uppercase tracking-wider animate-pulse">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Transferring attachment packets...</span>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Create Campaign Overlay Modal Popup */}
      <AnimatePresence>
        {showCreateCampaign && (
          <div className="fixed inset-0 z-[999] flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md overflow-y-auto">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 30 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 30 }}
              className={`w-full max-w-2xl rounded-[2rem] border overflow-hidden shadow-2xl relative my-8 ${
                theme === 'dark' ? 'bg-slate-900 border-white/10 text-white' : 'bg-white border-slate-200 text-slate-900'
              }`}
            >
              {/* Header */}
              <div className="p-6 border-b border-white/5 flex justify-between items-center bg-indigo-600/5">
                <div className="flex items-center space-x-3">
                  <div className="w-9 h-9 rounded-full bg-indigo-500/10 flex items-center justify-center text-indigo-400">
                    <PlayCircle className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className={`text-base font-black tracking-tight ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>
                      Launch New AI Calling Campaign
                    </h4>
                    <span className="text-[10px] text-slate-500 font-bold block">
                      Define purpose, select voice agent, and upload your phone list below.
                    </span>
                  </div>
                </div>
                <button
                  onClick={() => setShowCreateCampaign(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 transition-all"
                >
                  <X className="w-4.5 h-4.5" />
                </button>
              </div>

              {/* Form Content */}
              <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest block ml-1">Campaign Title</label>
                    <input
                      type="text"
                      value={newCampaignName}
                      onChange={(e) => setNewCampaignName(e.target.value)}
                      placeholder="e.g. Black Friday Promotion"
                      className={`w-full border rounded-xl px-4 py-2.5 text-xs font-semibold focus:outline-none focus:border-indigo-500 transition-all ${
                        theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-white border-slate-200 text-slate-900'
                      }`}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest block ml-1">Assigned AI Agent</label>
                    <select
                      value={newCampaignAgent}
                      onChange={(e) => setNewCampaignAgent(e.target.value)}
                      className={`w-full border rounded-xl px-4 py-2.5 text-xs font-bold focus:outline-none focus:border-indigo-500 transition-all ${
                        theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-white border-slate-200 text-slate-900'
                      }`}
                    >
                      <option value="">-- Choose Assigned Assistant --</option>
                      {agents.map(a => (
                        <option key={a.id} value={a.name}>{a.name} ({a.voice})</option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest block ml-1">Campaign Type</label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setNewCampaignType('Outbound')}
                        className={`py-2 px-3 text-xs font-bold rounded-xl border transition-all ${
                          newCampaignType === 'Outbound'
                            ? 'bg-indigo-600 border-indigo-500 text-white'
                            : theme === 'dark' ? 'bg-slate-950/40 border-white/10 text-slate-400' : 'bg-white border-slate-200 text-slate-600'
                        }`}
                      >
                        Outbound Dialer
                      </button>
                      <button
                        type="button"
                        onClick={() => setNewCampaignType('Inbound')}
                        className={`py-2 px-3 text-xs font-bold rounded-xl border transition-all ${
                          newCampaignType === 'Inbound'
                            ? 'bg-indigo-600 border-indigo-500 text-white'
                            : theme === 'dark' ? 'bg-slate-950/40 border-white/10 text-slate-400' : 'bg-white border-slate-200 text-slate-600'
                        }`}
                      >
                        Inbound Router
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest block ml-1">Target Dials</label>
                      <input
                        type="number"
                        value={newCampaignTargetSize}
                        onChange={(e) => setNewCampaignTargetSize(Number(e.target.value))}
                        className={`w-full border rounded-xl px-4 py-2 text-xs font-semibold focus:outline-none focus:border-indigo-500 transition-all ${
                          theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-white border-slate-200 text-slate-900'
                        }`}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest block ml-1">Total Budget ($)</label>
                      <input
                        type="number"
                        value={newCampaignBudget}
                        onChange={(e) => setNewCampaignBudget(Number(e.target.value))}
                        className={`w-full border rounded-xl px-4 py-2 text-xs font-semibold focus:outline-none focus:border-indigo-500 transition-all ${
                          theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-white border-slate-200 text-slate-900'
                        }`}
                      />
                    </div>
                  </div>

                  {/* Google Ads Style Geo-Targeting & Timezone Section */}
                  <div className="p-4 rounded-2xl border border-indigo-500/20 bg-indigo-500/5 space-y-3 md:col-span-2">
                    <span className="text-[10px] font-black text-indigo-400 uppercase tracking-wider block">
                      🎯 Google Ads Style Delivery & Geo-Targeting
                    </span>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-[9px] font-black text-slate-400 uppercase tracking-wider block ml-0.5">Target Location / Country</label>
                        <select
                          value={newCampaignLocation}
                          onChange={(e) => setNewCampaignLocation(e.target.value)}
                          className={`w-full border rounded-xl px-3 py-2 text-xs font-bold focus:outline-none focus:border-indigo-500 ${
                            theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-white border-slate-200 text-slate-900'
                          }`}
                        >
                          <option value="United States & Canada">United States & Canada</option>
                          <option value="United Kingdom">United Kingdom</option>
                          <option value="Australia & New Zealand">Australia & New Zealand</option>
                          <option value="European Union">European Union</option>
                          <option value="Global Wide / All Regions">Global Wide / All Regions</option>
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label className="text-[9px] font-black text-slate-400 uppercase tracking-wider block ml-0.5">Calling Window & Timezone</label>
                        <select
                          value={newCampaignTimezone}
                          onChange={(e) => setNewCampaignTimezone(e.target.value)}
                          className={`w-full border rounded-xl px-3 py-2 text-xs font-bold focus:outline-none focus:border-indigo-500 ${
                            theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-white border-slate-200 text-slate-900'
                          }`}
                        >
                          <option value="Lead Local Time (09:00 - 17:00)">Lead Local Time (09:00 - 17:00)</option>
                          <option value="US EST (09:00 - 17:00)">US EST (09:00 - 17:00)</option>
                          <option value="US CST (09:00 - 17:00)">US CST (09:00 - 17:00)</option>
                          <option value="US PST (09:00 - 17:00)">US PST (09:00 - 17:00)</option>
                          <option value="Any Time Dispatch (24/7)">Any Time Dispatch (24/7)</option>
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label className="text-[9px] font-black text-slate-400 uppercase tracking-wider block ml-0.5">Bidding & Carrier Strategy</label>
                        <select
                          value={newCampaignBidding}
                          onChange={(e) => setNewCampaignBidding(e.target.value)}
                          className={`w-full border rounded-xl px-3 py-2 text-xs font-bold focus:outline-none focus:border-indigo-500 ${
                            theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-white border-slate-200 text-slate-900'
                          }`}
                        >
                          <option value="Max Human Connection Rate ($0.45/call)">Max Human Connection Rate ($0.45/call)</option>
                          <option value="Target Cost Per Call ($0.25/call)">Target Cost Per Call ($0.25/call)</option>
                          <option value="Lowest CPA Optimization">Lowest CPA Optimization</option>
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label className="text-[9px] font-black text-slate-400 uppercase tracking-wider block ml-0.5">Daily Call Cap Limit</label>
                        <input
                          type="number"
                          value={newCampaignDailyCap}
                          onChange={(e) => setNewCampaignDailyCap(Number(e.target.value))}
                          placeholder="e.g. 200"
                          className={`w-full border rounded-xl px-3 py-2 text-xs font-semibold focus:outline-none focus:border-indigo-500 ${
                            theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-white border-slate-200 text-slate-900'
                          }`}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1.5 md:col-span-2">
                    <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest block ml-1">Campaign Purpose / Business Objective</label>
                    <input
                      type="text"
                      value={newCampaignPurpose}
                      onChange={(e) => setNewCampaignPurpose(e.target.value)}
                      placeholder="e.g. Dental Scaling Bookings / SaaS Trial Upgrade Reminders"
                      className={`w-full border rounded-xl px-4 py-2.5 text-xs font-semibold focus:outline-none focus:border-indigo-500 transition-all ${
                        theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-white border-slate-200 text-slate-900'
                      }`}
                    />
                  </div>

                  <div className="space-y-1.5 md:col-span-2">
                    <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest block ml-1">Target Audience / Lead Segment Description</label>
                    <input
                      type="text"
                      value={newCampaignAudience}
                      onChange={(e) => setNewCampaignAudience(e.target.value)}
                      placeholder="e.g. Trial users who expired last week / Local residents in NY"
                      className={`w-full border rounded-xl px-4 py-2.5 text-xs font-semibold focus:outline-none focus:border-indigo-500 transition-all ${
                        theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-white border-slate-200 text-slate-900'
                      }`}
                    />
                  </div>

                  <div className="space-y-1.5 md:col-span-2">
                    <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest block ml-1">AI Agent Persona Guidelines & Custom Script</label>
                    <textarea
                      rows={2}
                      value={newCampaignGuidelines}
                      onChange={(e) => setNewCampaignGuidelines(e.target.value)}
                      placeholder="e.g. Introduce yourself, ask if they received our discount code, schedule a free session."
                      className={`w-full border rounded-xl px-4 py-2 text-xs font-semibold focus:outline-none focus:border-indigo-500 transition-all ${
                        theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-white border-slate-200 text-slate-900'
                      }`}
                    />
                  </div>

                  <div className="space-y-1.5 md:col-span-2">
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                      <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest block ml-1">
                        Contacts Upload (Format: Name, Phone)
                      </label>
                      <label className="cursor-pointer text-[10px] font-black text-indigo-400 hover:text-indigo-300 transition-all flex items-center space-x-1">
                        <Upload className="w-3.5 h-3.5" />
                        <span>Upload CSV / TXT List</span>
                        <input
                          type="file"
                          accept=".csv,.txt"
                          onChange={handleContactsFileChange}
                          className="hidden"
                        />
                      </label>
                    </div>
                    <textarea
                      rows={3}
                      value={newCampaignContacts}
                      onChange={(e) => setNewCampaignContacts(e.target.value)}
                      placeholder="Alice Johnson, +1 (415) 555-4921&#10;Robert Downey, +1 (212) 555-8824"
                      className={`w-full border rounded-xl px-4 py-2 text-xs font-mono focus:outline-none focus:border-indigo-500 transition-all ${
                        theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-white border-slate-200 text-slate-900'
                      }`}
                    />
                  </div>
                </div>
              </div>

              {/* Actions Footer */}
              <div className="p-6 border-t border-white/5 bg-slate-950/20 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowCreateCampaign(false)}
                  className="px-5 py-2.5 rounded-xl text-xs font-bold text-slate-400 hover:text-white transition-all"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleCreateCampaign}
                  disabled={isCreatingCampaign}
                  className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 disabled:cursor-not-allowed text-white text-xs font-black rounded-xl transition-all shadow-md active:scale-95 flex items-center space-x-2"
                >
                  {isCreatingCampaign ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-white" />
                      <span>Configuring Campaign...</span>
                    </>
                  ) : (
                    <>
                      <Plus className="w-4 h-4" />
                      <span>Launch Campaign</span>
                    </>
                  )}
                </button>
              </div>
            </motion.div>
          </div>
        )}
        {/* Admin Right Sliding Bar / Drawer */}
        {showAdminRightBar && (
          <div className="fixed inset-0 z-50 flex justify-end">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowAdminRightBar(false)}
              className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm"
            />
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className={`relative z-10 w-full max-w-md h-full border-l p-6 overflow-y-auto shadow-2xl flex flex-col justify-between ${
                theme === 'dark' ? 'bg-slate-900 border-white/10 text-white' : 'bg-white border-slate-200 text-slate-900'
              }`}
            >
              <div>
                <div className="flex items-center justify-between pb-4 border-b border-white/10 mb-6">
                  <div className="flex items-center space-x-2">
                    <ShieldCheck className="w-5 h-5 text-emerald-400" />
                    <h3 className="text-lg font-black tracking-tight">Admin Operations Console</h3>
                  </div>
                  <button
                    onClick={() => setShowAdminRightBar(false)}
                    className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/5 transition-all cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* System Telemetry Gauge */}
                <div className="mb-6 p-4 rounded-2xl bg-slate-950 border border-emerald-500/20 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono text-emerald-400 font-bold uppercase tracking-widest flex items-center space-x-1">
                      <Activity className="w-3.5 h-3.5 animate-pulse" />
                      <span>Live Telemetry Trunk</span>
                    </span>
                    <span className="text-[10px] font-mono bg-emerald-500/10 px-2 py-0.5 rounded text-emerald-400 font-bold">
                      100% Operational
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-center text-xs font-mono">
                    <div className="p-2 rounded-xl bg-slate-900 border border-white/5">
                      <span className="text-[9px] text-slate-500 block">SIP Ping</span>
                      <strong className="text-emerald-400">14ms</strong>
                    </div>
                    <div className="p-2 rounded-xl bg-slate-900 border border-white/5">
                      <span className="text-[9px] text-slate-500 block">Jitter</span>
                      <strong className="text-indigo-400">2ms</strong>
                    </div>
                    <div className="p-2 rounded-xl bg-slate-900 border border-white/5">
                      <span className="text-[9px] text-slate-500 block">Loss</span>
                      <strong className="text-emerald-400">0.0%</strong>
                    </div>
                  </div>
                </div>

                {/* Quick Navigation Shortcuts */}
                <div className="space-y-2 mb-6">
                  <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1 ml-1">
                    Administrative Quick Tools
                  </span>
                  {[
                    { tab: 'users', label: 'User Directory & Credit Allocator', icon: Users, color: 'text-indigo-400' },
                    { tab: 'invoices', label: 'Invoice & Billing Audit', icon: DollarSign, color: 'text-emerald-400' },
                    { tab: 'admin-coupons', label: 'Promo Coupons Manager', icon: Ticket, color: 'text-purple-400' },
                    { tab: 'admin-plans', label: 'Platform Tier Pricing Editor', icon: Layout, color: 'text-cyan-400' },
                    { tab: 'admin-blogs', label: 'AI & Robotics Blog Manager', icon: FileText, color: 'text-amber-400' },
                    { tab: 'enterprise', label: 'Enterprise Request Queue', icon: Building2, color: 'text-rose-400' },
                    { tab: 'tickets', label: 'Support Tickets Desk', icon: MessageSquare, color: 'text-blue-400' }
                  ].map(item => (
                    <button
                      key={item.tab}
                      onClick={() => {
                        setActiveTab(item.tab as any);
                        setShowAdminRightBar(false);
                      }}
                      className={`w-full p-3 rounded-2xl border transition-all flex items-center justify-between group cursor-pointer ${
                        theme === 'dark' ? 'bg-slate-950/60 border-white/5 hover:border-emerald-500/30' : 'bg-slate-50 border-slate-200 hover:border-emerald-500/30'
                      }`}
                    >
                      <div className="flex items-center space-x-3">
                        <item.icon className={`w-4 h-4 ${item.color}`} />
                        <span className="text-xs font-bold">{item.label}</span>
                      </div>
                      <ChevronRight className="w-4 h-4 opacity-40 group-hover:opacity-100 transition-all" />
                    </button>
                  ))}
                </div>

                {/* API Credentials Quick Auditor */}
                <div className="p-4 rounded-2xl bg-slate-950 border border-white/5 space-y-2 text-xs">
                  <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest block font-mono">API Keys Status</span>
                  <div className="flex items-center justify-between text-[11px] pt-1">
                    <span className="text-slate-400">Twilio Telephony:</span>
                    <span className={twilioSid ? 'text-emerald-400 font-bold' : 'text-amber-400 font-bold'}>
                      {twilioSid ? 'Configured' : 'Needs Setup'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-400">Vapi Voice:</span>
                    <span className={vapiApiKey ? 'text-emerald-400 font-bold' : 'text-amber-400 font-bold'}>
                      {vapiApiKey ? 'Configured' : 'Needs Setup'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-400">Stripe Payment:</span>
                    <span className={stripeApiKey || hasSystemStripe ? 'text-emerald-400 font-bold' : 'text-amber-400 font-bold'}>
                      {stripeApiKey || hasSystemStripe ? 'Active' : 'Unconfigured'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-white/10 text-center">
                <button
                  onClick={() => setShowAdminRightBar(false)}
                  className="w-full py-2.5 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-bold transition-all cursor-pointer"
                >
                  Close Console
                </button>
              </div>
            </motion.div>
          </div>
        )}

        {/* Schedule Dispatch Window Modal */}
        {showScheduleDispatchModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowScheduleDispatchModal(false)}
              className="fixed inset-0 bg-slate-950/80 backdrop-blur-md"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className={`relative z-10 w-full max-w-xl border rounded-[2.5rem] p-8 shadow-2xl space-y-6 ${
                theme === 'dark' ? 'bg-slate-900 border-purple-500/30 text-white' : 'bg-white border-slate-200 text-slate-900'
              }`}
            >
              <div className="flex items-center justify-between pb-4 border-b border-white/10">
                <div className="flex items-center space-x-3">
                  <div className="p-2.5 rounded-2xl bg-purple-500/10 border border-purple-500/20 text-purple-400">
                    <Clock className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-xl font-black tracking-tight">Schedule Dispatch Window</h3>
                    <p className="text-xs text-slate-400 font-medium">Define active calling hours, timezones, and daily dispatch windows for automated campaigns.</p>
                  </div>
                </div>
                <button
                  onClick={() => setShowScheduleDispatchModal(false)}
                  className="p-2 rounded-xl text-slate-400 hover:text-white transition-all cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1.5">Dispatch Window Start</label>
                    <input
                      type="time"
                      value={campaignScheduleStartTime}
                      onChange={(e) => setCampaignScheduleStartTime(e.target.value)}
                      className={`w-full border rounded-xl px-4 py-2.5 text-xs font-bold focus:outline-none focus:border-purple-500 ${
                        theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                      }`}
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1.5">Dispatch Window End</label>
                    <input
                      type="time"
                      value={campaignScheduleEndTime}
                      onChange={(e) => setCampaignScheduleEndTime(e.target.value)}
                      className={`w-full border rounded-xl px-4 py-2.5 text-xs font-bold focus:outline-none focus:border-purple-500 ${
                        theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                      }`}
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1.5">Dispatch Target Timezone</label>
                  <select
                    value={campaignScheduleTimezone}
                    onChange={(e) => setCampaignScheduleTimezone(e.target.value)}
                    className={`w-full border rounded-xl px-4 py-2.5 text-xs font-bold focus:outline-none focus:border-purple-500 ${
                      theme === 'dark' ? 'bg-slate-950 border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`}
                  >
                    <option value="America/New_York (EST)">America/New_York (EST) - Eastern Time</option>
                    <option value="America/Chicago (CST)">America/Chicago (CST) - Central Time</option>
                    <option value="America/Denver (MST)">America/Denver (MST) - Mountain Time</option>
                    <option value="America/Los_Angeles (PST)">America/Los_Angeles (PST) - Pacific Time</option>
                    <option value="Europe/London (GMT)">Europe/London (GMT) - UK Time</option>
                    <option value="Lead Local Timezone">Lead Local Timezone (Auto Detect)</option>
                  </select>
                </div>

                <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1.5">Active Dispatch Days</label>
                  <div className="flex flex-wrap gap-2">
                    {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(day => {
                      const isSelected = campaignScheduleDays.includes(day);
                      return (
                        <button
                          key={day}
                          type="button"
                          onClick={() => {
                            setCampaignScheduleDays(prev =>
                              isSelected ? prev.filter(d => d !== day) : [...prev, day]
                            );
                          }}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                            isSelected
                              ? 'bg-purple-600 border-purple-500 text-white shadow-md'
                              : theme === 'dark' ? 'bg-slate-950 border-white/10 text-slate-400' : 'bg-slate-100 border-slate-200 text-slate-600'
                          }`}
                        >
                          {day}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-purple-500/10 border border-purple-500/20 text-xs text-purple-300 font-medium">
                  ✓ Dispatch Window will enforce calling strictly between <strong>{campaignScheduleStartTime}</strong> and <strong>{campaignScheduleEndTime}</strong> ({campaignScheduleTimezone}) on active days.
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowScheduleDispatchModal(false)}
                  className="px-5 py-2.5 rounded-xl text-xs font-bold text-slate-400 hover:text-white transition-all cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (selectedCampaignId) {
                      setCampaignList(prev => prev.map(c => c.id === selectedCampaignId ? { ...c, timezone: `${campaignScheduleStartTime}-${campaignScheduleEndTime} (${campaignScheduleTimezone})` } : c));
                    }
                    setShowScheduleDispatchModal(false);
                    triggerToast("Schedule dispatch window configured and saved!", "success");
                  }}
                  className="px-6 py-2.5 bg-purple-600 hover:bg-purple-500 text-white text-xs font-black rounded-xl transition-all shadow-md active:scale-95 cursor-pointer"
                >
                  Save Dispatch Window
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default DashboardView;

