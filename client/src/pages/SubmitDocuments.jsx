import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  HiUser,
  HiCurrencyDollar,
  HiDocumentText,
  HiUpload,
  HiCheckCircle,
  HiX,
  HiClipboardCopy,
  HiLockClosed,
  HiShieldCheck,
  HiArrowRight,
  HiExclamationCircle,
} from 'react-icons/hi';
import api from '../api';
import { tbolaLead } from '../utils/taboola';

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB
const ALLOWED_MIME_TYPES = ['application/pdf', 'image/jpeg', 'image/jpg', 'image/png'];
const ALLOWED_EXTENSIONS = ['.pdf', '.jpg', '.jpeg', '.png'];

const usStates = [
  'AL', 'AK', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DE', 'FL', 'GA',
  'HI', 'ID', 'IL', 'IN', 'IA', 'KS', 'KY', 'LA', 'ME', 'MD',
  'MA', 'MI', 'MN', 'MS', 'MO', 'MT', 'NE', 'NV', 'NH', 'NJ',
  'NM', 'NY', 'NC', 'ND', 'OH', 'OK', 'OR', 'PA', 'RI', 'SC',
  'SD', 'TN', 'TX', 'UT', 'VT', 'VA', 'WA', 'WV', 'WI', 'WY',
];

const documentFields = [
  { key: 'governmentIdFront', label: 'Government ID (Front)', desc: "Driver's license, state ID, or passport front" },
  { key: 'governmentIdBack', label: 'Government ID (Back)', desc: "Driver's license or state ID back" },
  { key: 'paystub', label: 'Recent Pay Stub', desc: 'Most recent pay stub (last 30 days)' },
  { key: 'bankStatement', label: 'Bank Statement', desc: 'Last 1–3 months bank statement' },
];

const formatFileSize = (bytes) => {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

const validateDocumentFile = (file) => {
  if (!file) return null;
  const lowerName = file.name.toLowerCase();
  const hasValidExt = ALLOWED_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
  const hasValidMime = ALLOWED_MIME_TYPES.includes(file.type);
  if (!hasValidMime && !hasValidExt) {
    return 'Invalid file type. Only PDF, JPG, and PNG files are allowed.';
  }
  if (file.size > MAX_FILE_SIZE) {
    return `"${file.name}" exceeds the 5MB file size limit.`;
  }
  return null;
};

function DocumentDropZone({ docKey, label, desc, file, previewUrl, errorMsg, onSelect, onRemove }) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);

  const handleFiles = (files) => {
    const selected = files?.[0];
    if (selected) onSelect(docKey, selected);
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        handleFiles(e.dataTransfer.files);
      }}
      className={`rounded-xl border-2 p-4 transition-all ${
        file
          ? 'border-accent/60 bg-accent/5'
          : errorMsg
          ? 'border-danger/60 bg-danger/5'
          : dragging
          ? 'border-primary bg-primary/5'
          : 'border-dashed border-gray-200 bg-light/40 hover:border-primary/50'
      }`}
    >
      <div className="flex items-start justify-between gap-2 mb-3">
        <div>
          <p className="text-sm font-semibold text-dark">{label}</p>
          <p className="text-xs text-muted">{desc}</p>
        </div>
        {file && <HiCheckCircle className="w-5 h-5 text-accent shrink-0" />}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept=".pdf,.jpg,.jpeg,.png"
        onChange={(e) => {
          handleFiles(e.target.files);
          e.target.value = '';
        }}
        className="hidden"
      />

      {file ? (
        <div className="bg-white rounded-lg border border-border/60 p-3 flex items-center gap-3">
          {previewUrl ? (
            <img src={previewUrl} alt={label} className="w-12 h-12 rounded-md object-cover border border-border shrink-0" />
          ) : (
            <div className="w-12 h-12 rounded-md bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <HiDocumentText className="w-6 h-6" />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-dark truncate" title={file.name}>{file.name}</p>
            <p className="text-[11px] text-muted">{formatFileSize(file.size)}</p>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="text-xs text-primary font-medium px-2 py-1 rounded hover:bg-primary/5"
            >
              Replace
            </button>
            <button
              type="button"
              onClick={() => onRemove(docKey)}
              className="p-1 text-muted hover:text-danger rounded hover:bg-danger/10"
              aria-label={`Remove ${label}`}
            >
              <HiX className="w-4 h-4" />
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="w-full py-4 px-3 rounded-lg border border-dashed border-gray-300 bg-white hover:border-primary hover:bg-primary/5 transition-all text-center cursor-pointer"
        >
          <HiUpload className="w-5 h-5 text-primary mx-auto mb-1" />
          <p className="text-xs font-medium text-dark">Click to upload or drag &amp; drop</p>
          <p className="text-[11px] text-muted mt-0.5">PDF, JPG, PNG up to 5MB</p>
        </button>
      )}

      {errorMsg && (
        <p className="text-xs text-danger mt-2 flex items-center gap-1">
          <HiExclamationCircle className="w-3.5 h-3.5 shrink-0" />
          {errorMsg}
        </p>
      )}
    </div>
  );
}

export default function SubmitDocuments() {
  const [personal, setPersonal] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    dob: '',
    ssnLast4: '',
    address: '',
    city: '',
    state: '',
    zip: '',
  });
  const [loan, setLoan] = useState({
    type: 'personal',
    amount: 25000,
    purpose: '',
    tenure: 36,
  });
  const [financial, setFinancial] = useState({
    employmentStatus: 'employed',
    employerName: '',
    monthlyIncome: '',
    creditScore: 'good-700-749',
    existingDebt: '',
  });

  const [files, setFiles] = useState({});
  const [previews, setPreviews] = useState({});
  const [fileErrors, setFileErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [error, setError] = useState('');

  // Post-submission state
  const [submitted, setSubmitted] = useState(false);
  const [appId, setAppId] = useState('');
  const [uploadedDocKeys, setUploadedDocKeys] = useState([]);
  const [copied, setCopied] = useState(false);

  // Account creation after submission
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [creatingAccount, setCreatingAccount] = useState(false);
  const [accountCreated, setAccountCreated] = useState(false);
  const [accountError, setAccountError] = useState('');

  const previewsRef = useRef(previews);
  previewsRef.current = previews;

  useEffect(() => {
    return () => {
      Object.values(previewsRef.current).forEach((url) => {
        if (url) URL.revokeObjectURL(url);
      });
    };
  }, []);

  const updatePersonal = (key, value) => setPersonal((p) => ({ ...p, [key]: value }));
  const updateLoan = (key, value) => setLoan((l) => ({ ...l, [key]: value }));
  const updateFinancial = (key, value) => setFinancial((f) => ({ ...f, [key]: value }));

  const handleSelectFile = (key, selectedFile) => {
    const validationError = validateDocumentFile(selectedFile);
    if (validationError) {
      setFileErrors((prev) => ({ ...prev, [key]: validationError }));
      return;
    }

    setFileErrors((prev) => ({ ...prev, [key]: '' }));
    if (previews[key]) URL.revokeObjectURL(previews[key]);

    const isImage = selectedFile.type.startsWith('image/');
    const nextPreview = isImage ? URL.createObjectURL(selectedFile) : '';

    setFiles((prev) => ({ ...prev, [key]: selectedFile }));
    setPreviews((prev) => ({ ...prev, [key]: nextPreview }));
  };

  const handleRemoveFile = (key) => {
    if (previews[key]) URL.revokeObjectURL(previews[key]);
    setFiles((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
    setPreviews((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
    setFileErrors((prev) => ({ ...prev, [key]: '' }));
  };

  const validateForm = () => {
    if (!personal.firstName.trim() || !personal.lastName.trim() || !personal.email.trim() || !personal.phone.trim()) {
      setError('Please fill in your First Name, Last Name, Email, and Phone Number.');
      return false;
    }
    if (personal.ssnLast4 && personal.ssnLast4.length !== 4) {
      setError('If provided, SSN (Last 4 Digits) must be exactly 4 digits.');
      return false;
    }
    const amt = Number(loan.amount);
    if (!amt || amt < 1000 || amt > 500000) {
      setError('Loan amount must be between $1,000 and $500,000.');
      return false;
    }
    if (!loan.purpose.trim()) {
      setError('Please enter the purpose of your loan.');
      return false;
    }
    return true;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!validateForm()) {
      window.scrollTo({ top: 180, behavior: 'smooth' });
      return;
    }

    setSubmitting(true);
    setUploadProgress(0);

    try {
      const formData = new FormData();
      formData.append('personalInfo', JSON.stringify(personal));
      formData.append(
        'loanDetails',
        JSON.stringify({
          ...loan,
          amount: Number(loan.amount),
          tenure: Number(loan.tenure),
        })
      );
      formData.append(
        'financialInfo',
        JSON.stringify({
          ...financial,
          monthlyIncome: Number(financial.monthlyIncome) || 0,
          existingDebt: Number(financial.existingDebt) || 0,
        })
      );

      const attachedKeys = [];
      documentFields.forEach(({ key }) => {
        if (files[key]) {
          formData.append(key, files[key]);
          attachedKeys.push(key);
        }
      });

      const res = await api.post('/applications/submit', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (progressEvent) => {
          if (progressEvent.total) {
            setUploadProgress(Math.round((progressEvent.loaded * 100) / progressEvent.total));
          }
        },
      });

      setAppId(res.data.applicationId);
      setUploadedDocKeys(attachedKeys);
      setSubmitted(true);
      tbolaLead();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to submit form. Please check your details and try again.');
      window.scrollTo({ top: 180, behavior: 'smooth' });
    } finally {
      setSubmitting(false);
    }
  };

  const copyAppId = () => {
    navigator.clipboard.writeText(appId);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleCreateAccount = async (e) => {
    e.preventDefault();
    setAccountError('');
    if (password.length < 6) {
      setAccountError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setAccountError('Passwords do not match.');
      return;
    }

    setCreatingAccount(true);
    try {
      const res = await api.post('/users/register', {
        firstName: personal.firstName,
        lastName: personal.lastName,
        email: personal.email,
        phone: personal.phone,
        password,
      });
      localStorage.setItem('userToken', res.data.token);
      localStorage.setItem('user', JSON.stringify(res.data.user));
      setAccountCreated(true);
    } catch (err) {
      setAccountError(err.response?.data?.message || 'Failed to create account.');
    } finally {
      setCreatingAccount(false);
    }
  };

  const selectedDocCount = documentFields.filter(({ key }) => Boolean(files[key])).length;

  if (submitted) {
    return (
      <div className="pt-20 min-h-screen bg-light flex items-center py-12">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="max-w-xl mx-auto bg-white rounded-2xl shadow-xl p-8 sm:p-10 text-center w-full mx-4"
        >
          <div className="w-20 h-20 rounded-full bg-accent/10 flex items-center justify-center mx-auto mb-6">
            <HiCheckCircle className="w-12 h-12 text-accent" />
          </div>
          <h2 className="text-2xl font-heading font-bold text-dark mb-2">
            {uploadedDocKeys.length > 0 ? 'Form & Documents Submitted!' : 'Application Submitted!'}
          </h2>
          <p className="text-muted mb-6">
            Thank you, {personal.firstName}. Your information has been received and our team will review it shortly.
          </p>

          <div className="bg-light rounded-xl p-6 mb-6">
            <p className="text-sm text-muted mb-1">Your Application ID</p>
            <div className="flex items-center justify-center gap-3">
              <p className="text-3xl font-heading font-bold text-primary">{appId}</p>
              <button onClick={copyAppId} className="p-2 rounded-lg hover:bg-primary/10 transition-colors" title="Copy">
                <HiClipboardCopy className={`w-5 h-5 ${copied ? 'text-accent' : 'text-muted'}`} />
              </button>
            </div>
            {copied && <p className="text-xs text-accent mt-1">Copied!</p>}
          </div>

          <div className="bg-light/70 rounded-xl p-5 mb-6 text-left border border-border/50">
            <p className="text-sm font-semibold text-dark mb-3">Document Upload Summary</p>
            <div className="grid grid-cols-2 gap-2 text-xs">
              {documentFields.map(({ key, label }) => {
                const isAttached = uploadedDocKeys.includes(key);
                return (
                  <div key={key} className={`flex items-center gap-2 p-2 rounded-lg ${isAttached ? 'bg-green-50 text-green-700' : 'bg-white text-muted'}`}>
                    <HiCheckCircle className={`w-4 h-4 shrink-0 ${isAttached ? 'text-green-600' : 'text-gray-300'}`} />
                    <span className="truncate">{label}</span>
                  </div>
                );
              })}
            </div>
            {uploadedDocKeys.length < 4 && (
              <p className="text-xs text-muted mt-3">
                Need to upload remaining documents later? Visit{' '}
                <Link to="/track" className="text-primary font-medium hover:underline">Track Application</Link> anytime with your email and Application ID.
              </p>
            )}
          </div>

          {!accountCreated ? (
            <div className="bg-gradient-to-br from-primary/5 to-secondary/5 rounded-xl p-6 mb-6 text-left border border-primary/10">
              <h3 className="text-base font-heading font-bold text-dark mb-1">Create Your Account (Optional)</h3>
              <p className="text-sm text-muted mb-4">Set a password to track your status, upload additional documents, and view updates.</p>

              {accountError && (
                <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-600 text-sm">{accountError}</div>
              )}

              <form onSubmit={handleCreateAccount} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-dark mb-1">Email</label>
                  <input type="email" disabled value={personal.email} className="w-full px-4 py-2.5 rounded-lg border border-gray-200 bg-gray-100 text-dark text-sm opacity-70" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-dark mb-1">Password</label>
                  <div className="relative">
                    <HiLockClosed className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Min 6 characters" className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-gray-200 bg-white text-dark text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary" />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-dark mb-1">Confirm Password</label>
                  <div className="relative">
                    <HiLockClosed className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <input type="password" required value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="Re-enter password" className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-gray-200 bg-white text-dark text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary" />
                  </div>
                </div>
                <button type="submit" disabled={creatingAccount} className="w-full py-3 bg-primary text-white font-semibold rounded-lg hover:bg-primary-dark disabled:opacity-50 transition-colors text-sm">
                  {creatingAccount ? 'Creating Account...' : 'Create Account & Go to Dashboard'}
                </button>
              </form>
            </div>
          ) : (
            <div className="bg-green-50 border border-green-200 rounded-xl p-6 mb-6">
              <HiCheckCircle className="w-8 h-8 text-green-500 mx-auto mb-2" />
              <p className="text-sm font-semibold text-green-800 mb-1">Account Created!</p>
              <p className="text-xs text-green-600">You can now access your dashboard anytime.</p>
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            {accountCreated ? (
              <Link
                to="/dashboard"
                className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-primary text-white font-semibold rounded-xl hover:bg-primary-dark transition-colors"
              >
                Go to Dashboard <HiArrowRight className="w-4 h-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/track"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-primary text-white font-semibold rounded-xl hover:bg-primary-dark transition-colors text-sm"
                >
                  Track Application <HiArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-light text-muted font-medium rounded-xl hover:bg-gray-200 transition-colors text-sm"
                >
                  Return Home
                </Link>
              </>
            )}
          </div>
        </motion.div>
      </div>
    );
  }

  const inputClass = 'w-full px-4 py-3 rounded-xl border border-border bg-light/50 text-dark text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-colors';
  const labelClass = 'block text-sm font-medium text-dark mb-2';

  return (
    <div className="pt-20 bg-light min-h-screen">
      {/* Hero */}
      <section className="bg-gradient-to-br from-primary to-primary-dark py-16">
        <div className="max-w-4xl mx-auto px-4 text-center">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
            <div className="inline-flex items-center gap-2 bg-white/10 backdrop-blur-sm text-secondary px-4 py-1.5 rounded-full text-xs font-medium mb-4">
              <HiShieldCheck className="w-4 h-4" />
              Your information is protected with 256-bit SSL encryption.
            </div>
            <h1 className="text-3xl sm:text-4xl font-heading font-bold text-white mb-4">
              Submit Your Form &amp; Upload Documents
            </h1>
            <p className="text-gray-300 max-w-2xl mx-auto">
              Fill out your information below and securely attach your supporting documents in one place. Document uploads are optional — you can attach them now or upload later.
            </p>
          </motion.div>
        </div>
      </section>

      {/* Main Content */}
      <section className="max-w-4xl mx-auto px-4 -mt-8 pb-24 relative z-10">
        {/* Existing applicant banner */}
        <div className="bg-white rounded-2xl shadow-md border border-border/50 p-4 sm:px-6 mb-6 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-body">
            Already submitted an application and only need to upload documents?
          </p>
          <Link to="/track" className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline">
            Upload to existing application <HiArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <form onSubmit={handleSubmit} className="space-y-8">
          {error && (
            <div className="p-4 bg-danger/10 border border-danger/20 rounded-xl text-danger text-sm flex items-center gap-2">
              <HiExclamationCircle className="w-5 h-5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* 1. Personal Information */}
          <div className="bg-white rounded-2xl shadow-sm border border-border/50 p-6 sm:p-8">
            <div className="flex items-center gap-3 mb-6 pb-4 border-b border-border/50">
              <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                <HiUser className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-xl font-heading font-bold text-dark">1. Personal Information</h2>
                <p className="text-xs text-muted">Tell us who you are and how we can reach you.</p>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-5">
              <div>
                <label className={labelClass}>First Name *</label>
                <input required className={inputClass} value={personal.firstName} onChange={(e) => updatePersonal('firstName', e.target.value)} placeholder="John" />
              </div>
              <div>
                <label className={labelClass}>Last Name *</label>
                <input required className={inputClass} value={personal.lastName} onChange={(e) => updatePersonal('lastName', e.target.value)} placeholder="Doe" />
              </div>
              <div>
                <label className={labelClass}>Email Address *</label>
                <input required type="email" className={inputClass} value={personal.email} onChange={(e) => updatePersonal('email', e.target.value)} placeholder="john@example.com" />
              </div>
              <div>
                <label className={labelClass}>Phone Number *</label>
                <input required type="tel" className={inputClass} value={personal.phone} onChange={(e) => updatePersonal('phone', e.target.value)} placeholder="(555) 123-4567" />
              </div>
              <div>
                <label className={labelClass}>Date of Birth</label>
                <input type="date" className={inputClass} value={personal.dob} onChange={(e) => updatePersonal('dob', e.target.value)} />
              </div>
              <div>
                <label className={labelClass}>SSN (Last 4 Digits)</label>
                <input maxLength="4" className={inputClass} value={personal.ssnLast4} onChange={(e) => updatePersonal('ssnLast4', e.target.value.replace(/\D/g, '').slice(0, 4))} placeholder="1234 (optional)" />
              </div>
              <div className="sm:col-span-2">
                <label className={labelClass}>Street Address</label>
                <input className={inputClass} value={personal.address} onChange={(e) => updatePersonal('address', e.target.value)} placeholder="123 Main Street" />
              </div>
              <div>
                <label className={labelClass}>City</label>
                <input className={inputClass} value={personal.city} onChange={(e) => updatePersonal('city', e.target.value)} placeholder="Dallas" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className={labelClass}>State</label>
                  <select className={inputClass} value={personal.state} onChange={(e) => updatePersonal('state', e.target.value)}>
                    <option value="">Select</option>
                    {usStates.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelClass}>ZIP Code</label>
                  <input className={inputClass} value={personal.zip} onChange={(e) => updatePersonal('zip', e.target.value)} placeholder="75201" />
                </div>
              </div>
            </div>
          </div>

          {/* 2. Loan & Financial Details */}
          <div className="bg-white rounded-2xl shadow-sm border border-border/50 p-6 sm:p-8">
            <div className="flex items-center gap-3 mb-6 pb-4 border-b border-border/50">
              <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                <HiCurrencyDollar className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-xl font-heading font-bold text-dark">2. Loan &amp; Financial Details</h2>
                <p className="text-xs text-muted">Help us match you with suitable lending partners.</p>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-5">
              <div>
                <label className={labelClass}>Loan Type *</label>
                <select className={inputClass} value={loan.type} onChange={(e) => updateLoan('type', e.target.value)}>
                  <option value="personal">Personal Loan</option>
                  <option value="business">Business Loan</option>
                  <option value="mortgage">Mortgage Loan</option>
                  <option value="auto">Auto Loan</option>
                  <option value="student">Student Loan</option>
                  <option value="debt-consolidation">Debt Consolidation</option>
                </select>
              </div>
              <div>
                <label className={labelClass}>Requested Amount ($) *</label>
                <input
                  required
                  type="number"
                  min="1000"
                  max="500000"
                  step="500"
                  className={inputClass}
                  value={loan.amount}
                  onChange={(e) => updateLoan('amount', e.target.value)}
                  placeholder="25000"
                />
                <p className="text-xs text-muted mt-1">$1,000 – $500,000</p>
              </div>
              <div>
                <label className={labelClass}>Desired Term (Months)</label>
                <select className={inputClass} value={loan.tenure} onChange={(e) => updateLoan('tenure', Number(e.target.value))}>
                  {[12, 24, 36, 48, 60, 84, 120, 180, 240, 360].map((m) => (
                    <option key={m} value={m}>{m} months</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelClass}>Employment Status</label>
                <select className={inputClass} value={financial.employmentStatus} onChange={(e) => updateFinancial('employmentStatus', e.target.value)}>
                  <option value="employed">Employed</option>
                  <option value="self-employed">Self-Employed</option>
                  <option value="unemployed">Unemployed</option>
                  <option value="retired">Retired</option>
                  <option value="student">Student</option>
                </select>
              </div>
              <div>
                <label className={labelClass}>Employer / Business Name</label>
                <input className={inputClass} value={financial.employerName} onChange={(e) => updateFinancial('employerName', e.target.value)} placeholder="Company name" />
              </div>
              <div>
                <label className={labelClass}>Estimated Monthly Income ($)</label>
                <input type="number" min="0" className={inputClass} value={financial.monthlyIncome} onChange={(e) => updateFinancial('monthlyIncome', e.target.value)} placeholder="5000" />
              </div>
              <div>
                <label className={labelClass}>Credit Score Range</label>
                <select className={inputClass} value={financial.creditScore} onChange={(e) => updateFinancial('creditScore', e.target.value)}>
                  <option value="excellent-750+">Excellent (750+)</option>
                  <option value="good-700-749">Good (700-749)</option>
                  <option value="fair-650-699">Fair (650-699)</option>
                  <option value="poor-below-650">Poor (Below 650)</option>
                  <option value="no-credit">No Credit History</option>
                </select>
              </div>
              <div>
                <label className={labelClass}>Existing Monthly Debt ($)</label>
                <input type="number" min="0" className={inputClass} value={financial.existingDebt} onChange={(e) => updateFinancial('existingDebt', e.target.value)} placeholder="0" />
              </div>
              <div className="sm:col-span-2">
                <label className={labelClass}>Loan Purpose *</label>
                <textarea required rows="2" className={inputClass} value={loan.purpose} onChange={(e) => updateLoan('purpose', e.target.value)} placeholder="Briefly describe how you plan to use the funds..." />
              </div>
            </div>
          </div>

          {/* 3. Document Uploads (Optional) */}
          <div className="bg-white rounded-2xl shadow-sm border border-border/50 p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-6 pb-4 border-b border-border/50">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                  <HiUpload className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-xl font-heading font-bold text-dark">3. Upload Documents (Optional)</h2>
                  <p className="text-xs text-muted">Upload your supporting documents now to speed up review, or skip and add them later.</p>
                </div>
              </div>
              <span className={`text-xs font-semibold px-3 py-1 rounded-full ${selectedDocCount > 0 ? 'bg-accent/10 text-accent-dark' : 'bg-light text-muted'}`}>
                {selectedDocCount} of 4 selected
              </span>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              {documentFields.map(({ key, label, desc }) => (
                <DocumentDropZone
                  key={key}
                  docKey={key}
                  label={label}
                  desc={desc}
                  file={files[key]}
                  previewUrl={previews[key]}
                  errorMsg={fileErrors[key]}
                  onSelect={handleSelectFile}
                  onRemove={handleRemoveFile}
                />
              ))}
            </div>

            <p className="text-xs text-muted mt-4 flex items-center gap-1.5">
              <HiLockClosed className="w-3.5 h-3.5 text-primary shrink-0" />
              Your information is protected with 256-bit SSL encryption. Accepted formats: PDF, JPG, PNG (max 5MB per file).
            </p>
          </div>

          {/* Submit Section */}
          <div className="bg-white rounded-2xl shadow-sm border border-border/50 p-6 sm:p-8 text-center">
            <p className="text-xs text-muted max-w-xl mx-auto mb-5 leading-relaxed">
              By submitting this form, you agree to be contacted by Apex Finance LLC and its lending partners. We are not a lender. Submitting does not guarantee loan approval.
            </p>

            {submitting && uploadProgress > 0 && selectedDocCount > 0 && (
              <div className="max-w-md mx-auto mb-5">
                <div className="flex justify-between text-xs text-muted mb-1">
                  <span>Uploading documents...</span>
                  <span>{uploadProgress}%</span>
                </div>
                <div className="w-full h-2 bg-light rounded-full overflow-hidden">
                  <div className="h-full bg-primary transition-all duration-200" style={{ width: `${uploadProgress}%` }} />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center gap-2 px-10 py-4 bg-gradient-to-r from-accent to-accent-dark text-white font-semibold rounded-xl hover:shadow-lg transition-all text-base disabled:opacity-50 cursor-pointer"
            >
              <HiUpload className="w-5 h-5" />
              {submitting
                ? 'Submitting...'
                : selectedDocCount > 0
                ? `Submit Form & ${selectedDocCount} Document${selectedDocCount > 1 ? 's' : ''}`
                : 'Submit Application'}
            </button>

            <p className="text-xs text-muted max-w-2xl mx-auto mt-5 leading-relaxed">
              Apex Finance LLC is not a lender. We are a free loan matching service that connects borrowers with a network of licensed lenders. We do not make credit decisions or issue loans. Loan approval, terms, and rates are determined solely by the lender. Not all applicants will qualify.
            </p>
          </div>
        </form>
      </section>
    </div>
  );
}
