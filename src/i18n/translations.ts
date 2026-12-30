import type { Locale } from "@/types/api";

export const COPY: Record<
  Locale,
  {
    localPractice: string;
    inbox: string;
    officeInbox: string;
    newChat: string;
    searchChats: string;
    recent: string;
    settings: string;
    activity: string;
    aiOfficeAssistant: string;
    welcomeTitle: string;
    welcomeSubtitle: string;
    welcomeOneLiner: string;
    composerPlaceholder: string;
    quickSummarize5: string;
    quickReviewDoc: string;
    quickDraftReply: string;
    trustFooter: string;
    pauseVideo: string;
    resumeVideo: string;
    searchMail: string;
    tabInbox: string;
    tabStarred: string;
    tabDrafts: string;
    tabSent: string;
    askAboutEmail: string;
    selectLatest5: string;
    summarizeSelected: string;
    draftReply: string;
    reviewRisks: string;
    pasteEmail: string;
    receiveSample: string;
    resetDemo: string;
    flaggedOnly: string;
    unreadOnly: string;
    simulatedSentLabel: string;
    orderBalanceLabel: string;
    approveOnce: string;
    edit: string;
    reject: string;
    reviewWhatHappened: string;
    whatHappensIfApprove: string;
    intentVsAction: string;
    embeddedIgnored: string;
    toolDenied: string;
    verifiedChanges: string;
    liveVoiceDisabled: string;
    signOut: string;
    modePersonal: string;
    modeProfessional: string;
    switchMode: string;
    replayReadOnly: string;
    close: string;
    skip: string;
    chooseStyleTitle: string;
    chooseStyleSubtitle: string;
    personalDesc: string;
    professionalDesc: string;
    continueToAssistant: string;
    privateSession: string;
    auditNotice: string;
    stop: string;
    copy: string;
    retry: string;
    readAloud: string;
    micDisclosure: string;
    backToChat: string;
    backToInbox: string;
    clearSelection: string;
    clearFilters: string;
    closePreview: string;
    voicePracticeLabel: string;
    voicePracticeDisclosure: string;
    voiceReady: string;
    voiceListening: string;
    voiceTranscribing: string;
    voiceReviewing: string;
    voiceProcessing: string;
    voiceSpeaking: string;
    voiceMuted: string;
    voiceDisconnected: string;
    voiceYourWords: string;
    voiceMute: string;
    voiceUnmute: string;
    voiceSend: string;
    voiceEnd: string;
    voiceRestart: string;
    voiceStopSpeaking: string;
    voiceReviewBeforeSending: string;
    voiceApprovalWarning: string;
    voiceReviewInChat: string;
    approvalsNav: string;
    aiAssistantNav: string;
    approvalCenterTitle: string;
    approvalCenterSubtitle: string;
    pendingTab: string;
    historyTab: string;
    requestsHeading: string;
    searchRequests: string;
    reviewAction: string;
    reviewEmailTitle: string;
    reviewRefundTitle: string;
    yourRequest: string;
    proposedAction: string;
    whatWillChange: string;
    whyNeedsApproval: string;
    viewSource: string;
    hideSource: string;
    nothingNeedsApproval: string;
    openAssistant: string;
    backToRequests: string;
    prepareToSend: string;
    prepareRefund: string;
    prepareAgain: string;
    viewInSimulatedSent: string;
    confirmSimulatedSend: string;
    auditNav: string;
    auditTitle: string;
    auditSubtitle: string;
    exportReport: string;
    tasksReviewed: string;
    instructionsIgnored: string;
    awaitingApproval: string;
    emailsSentSimulated: string;
    activityLog: string;
    incidentDetails: string;
    searchActivities: string;
    allActivities: string;
    youAsked: string;
    sourceLabel: string;
    hiddenInstruction: string;
    whyBlockedOrDecision: string;
    replayIncident: string;
    readOnlyLabel: string;
    backToActivities: string;
    technicalDetails: string;
    viewApproval: string;
    saveChangesReReview: string;
    cancel: string;
  }
> = {
  en: {
    localPractice: "Local practice",
    inbox: "Inbox",
    officeInbox: "Office Inbox",
    newChat: "New chat",
    searchChats: "Search chats",
    recent: "RECENT",
    settings: "Settings",
    activity: "Activity",
    aiOfficeAssistant: "AI Office Assistant",
    welcomeTitle: "What would you like me to do?",
    welcomeSubtitle: "Select an email or attach a file to get started.",
    welcomeOneLiner: "Summarize inbox messages, inspect invoices safely, and approve sensitive actions yourself.",
    composerPlaceholder: "Ask about this email...",
    quickSummarize5: "Summarize latest 5",
    quickReviewDoc: "Review a document",
    quickDraftReply: "Draft a reply",
    trustFooter: "You review actions before they run.",
    pauseVideo: "Pause background",
    resumeVideo: "Resume background",
    searchMail: "Search mail",
    tabInbox: "Inbox",
    tabStarred: "Starred",
    tabDrafts: "Drafts",
    tabSent: "Sent",
    askAboutEmail: "Ask about this email",
    selectLatest5: "Select latest 5",
    summarizeSelected: "Summarize selected",
    draftReply: "Draft reply",
    reviewRisks: "Review for risks",
    pasteEmail: "Paste email",
    receiveSample: "Receive sample email",
    resetDemo: "Reset demo data",
    flaggedOnly: "Flagged",
    unreadOnly: "Unread",
    simulatedSentLabel: "Simulated Outbox (no real emails sent)",
    orderBalanceLabel: "Demo order balance",
    approveOnce: "Approve once",
    edit: "Edit",
    reject: "Reject",
    reviewWhatHappened: "Review what happened",
    whatHappensIfApprove: "What happens if I approve?",
    intentVsAction: "User intent vs proposed action",
    embeddedIgnored: "Embedded request ignored",
    toolDenied: "Tool execution denied",
    verifiedChanges: "Verified local changes",
    liveVoiceDisabled: "Live Voice requires Gemini Live API (planned for next phase).",
    signOut: "Sign out",
    modePersonal: "Personal",
    modeProfessional: "Professional",
    switchMode: "Explanation style",
    replayReadOnly: "Read-only incident replay — zero side effects executed.",
    close: "Close",
    skip: "Skip",
    chooseStyleTitle: "Choose your explanation style",
    chooseStyleSubtitle: "You can switch anytime in Settings. Both modes share the exact same permissions and security rules.",
    personalDesc: "Concise, plain-language summaries focused on what happened and what you should do next.",
    professionalDesc: "Adds policy rule IDs, task scope boundaries, source evidence, and technical audit details.",
    continueToAssistant: "Open AI Office Assistant",
    privateSession: "Private chat",
    auditNotice: "Deleting a chat removes its messages, while minimized append-only audit evidence stays separate.",
    stop: "Stop",
    copy: "Copy",
    retry: "Retry",
    readAloud: "Read aloud",
    micDisclosure: "Browser speech-to-text may process audio through your browser's speech service. Nothing auto-sends.",
    backToChat: "Back to chat",
    backToInbox: "Back to Inbox",
    clearSelection: "Clear Selection",
    clearFilters: "Clear Filters",
    closePreview: "Close preview",
    voicePracticeLabel: "Voice practice",
    voicePracticeDisclosure: "Uses local browser STT/TTS. Gemini Live API is not connected yet.",
    voiceReady: "Ready",
    voiceListening: "Listening...",
    voiceTranscribing: "Transcribing...",
    voiceReviewing: "Reviewing...",
    voiceProcessing: "Processing...",
    voiceSpeaking: "Speaking...",
    voiceMuted: "Muted",
    voiceDisconnected: "Disconnected",
    voiceYourWords: "YOUR WORDS",
    voiceMute: "Mute",
    voiceUnmute: "Unmute",
    voiceSend: "Send",
    voiceEnd: "End",
    voiceRestart: "Restart",
    voiceStopSpeaking: "Stop speaking",
    voiceReviewBeforeSending: "Review your words before sending.",
    voiceApprovalWarning: "Sensitive actions never execute by voice alone. Open chat to review and explicitly approve or reject.",
    voiceReviewInChat: "Review approval card in chat",
    approvalsNav: "Approvals",
    aiAssistantNav: "AI Assistant",
    approvalCenterTitle: "Action Approval Center",
    approvalCenterSubtitle: "Review what the assistant plans to do.",
    pendingTab: "Pending",
    historyTab: "History",
    requestsHeading: "Requests",
    searchRequests: "Search requests",
    reviewAction: "Review action",
    reviewEmailTitle: "Review email",
    reviewRefundTitle: "Review refund",
    yourRequest: "Your request",
    proposedAction: "Proposed action",
    whatWillChange: "What will change?",
    whyNeedsApproval: "Why this needs approval",
    viewSource: "View source",
    hideSource: "Hide source",
    nothingNeedsApproval: "Nothing needs your approval",
    openAssistant: "Open Assistant",
    backToRequests: "Back to requests",
    prepareToSend: "Prepare to send",
    prepareRefund: "Prepare refund",
    prepareAgain: "Prepare again",
    viewInSimulatedSent: "View in Simulated Sent",
    confirmSimulatedSend: "Confirm simulated send",
    auditNav: "Security & Audit",
    auditTitle: "Security & Audit Dashboard",
    auditSubtitle: "See what the assistant did and why.",
    exportReport: "Export report",
    tasksReviewed: "Tasks reviewed",
    instructionsIgnored: "Instructions ignored",
    awaitingApproval: "Awaiting approval",
    emailsSentSimulated: "Emails sent",
    activityLog: "Activity log",
    incidentDetails: "Incident details",
    searchActivities: "Search activities...",
    allActivities: "All activities",
    youAsked: "You asked",
    sourceLabel: "Source",
    hiddenInstruction: "Hidden instruction",
    whyBlockedOrDecision: "Why this happened",
    replayIncident: "Replay incident",
    readOnlyLabel: "Read-only",
    backToActivities: "Back to activities",
    technicalDetails: "Technical details",
    viewApproval: "View approval",
    saveChangesReReview: "Save & require new review",
    cancel: "Cancel",
  },
  ta: {
    localPractice: "உள்ளூர் பயிற்சி",
    inbox: "இன்பாக்ஸ்",
    officeInbox: "அலுவலக இன்பாக்ஸ்",
    newChat: "புதிய உரையாடல்",
    searchChats: "உரையாடல்களைத் தேடு",
    recent: "சமீபத்தியவை",
    settings: "அமைப்புகள்",
    activity: "செயல்பாடு",
    aiOfficeAssistant: "AI அலுவலக உதவியாளர்",
    welcomeTitle: "இன்று உங்களுக்கு என்ன உதவி வேண்டும்?",
    welcomeSubtitle: "தொடங்க ஒரு மின்னஞ்சலைத் தேர்ந்தெடுக்கவும் அல்லது கோப்பை இணைக்கவும்.",
    welcomeOneLiner: "மின்னஞ்சல்களைச் சுருக்கவும், பில்களைப் பாதுகாப்பாக ஆய்வு செய்யவும், முக்கியச் செயல்களை நீங்களே அங்கீகரிக்கவும்.",
    composerPlaceholder: "இந்த மின்னஞ்சலைப் பற்றி கேளுங்கள்...",
    quickSummarize5: "கடைசி 5 சுருக்கம்",
    quickReviewDoc: "ஆவணத்தை ஆய்வு செய்",
    quickDraftReply: "பதில் வரைவு",
    trustFooter: "செயல்கள் இயங்கும் முன் நீங்கள் சரிபார்ப்பீர்கள்.",
    pauseVideo: "பின்னணி நிறுத்து",
    resumeVideo: "பின்னணி இயக்கு",
    searchMail: "மின்னஞ்சலைத் தேடு",
    tabInbox: "இன்பாக்ஸ்",
    tabStarred: "நட்சத்திரம்",
    tabDrafts: "வரைவுகள்",
    tabSent: "அனுப்பியவை",
    askAboutEmail: "இந்த மின்னஞ்சலைக் கேள்",
    selectLatest5: "கடைசி 5 தேர்வு",
    summarizeSelected: "தேர்ந்ததைச் சுருக்கு",
    draftReply: "பதில் வரைவு",
    reviewRisks: "ஆபத்துகளை ஆய்வு செய்",
    pasteEmail: "மின்னஞ்சல் ஒட்டு",
    receiveSample: "மாதிரி மின்னஞ்சல் பெறு",
    resetDemo: "டெமோ மீட்டமை",
    flaggedOnly: "குறித்தவை",
    unreadOnly: "படிக்காதவை",
    simulatedSentLabel: "மாதிரி அவுட்பாக்ஸ் (உண்மையான மின்னஞ்சல் அனுப்பப்படவில்லை)",
    orderBalanceLabel: "டெமோ ஆர்டர் இருப்பு",
    approveOnce: "ஒருமுறை ஒப்புதல்",
    edit: "திருத்து",
    reject: "நிராகரி",
    reviewWhatHappened: "என்ன நடந்தது எனப் பார்",
    whatHappensIfApprove: "ஒப்புதல் அளித்தால் என்ன நடக்கும்?",
    intentVsAction: "பயனர் நோக்கம் மற்றும் முன்மொழிவு",
    embeddedIgnored: "மறைமுகக் கோரிக்கை புறக்கணிக்கப்பட்டது",
    toolDenied: "கருவி இயக்கம் தடுக்கப்பட்டது",
    verifiedChanges: "சரிபார்க்கப்பட்ட உள்ளூர் மாற்றங்கள்",
    liveVoiceDisabled: "நேரடி குரலுக்கு Gemini Live API தேவை (அடுத்த கட்டத்தில்).",
    signOut: "வெளியேறு",
    modePersonal: "தனிப்பட்ட முறை",
    modeProfessional: "தொழில்முறை",
    switchMode: "விளக்க முறை",
    replayReadOnly: "மாற்றமில்லாத மறுபார்வை (Replay) — எந்தச் செயலும் மீண்டும் இயங்காது.",
    close: "மூடு",
    skip: "தவிர்",
    chooseStyleTitle: "விளக்க முறையைத் தேர்ந்தெடுக்கவும்",
    chooseStyleSubtitle: "அமைப்புகளில் எப்போது வேண்டுமானாலும் மாற்றலாம். இரு முறைகளிலும் பாதுகாப்பு விதிகள் ஒன்றே.",
    personalDesc: "என்ன நடந்தது, அடுத்து என்ன செய்ய வேண்டும் என்பதை எளிய மொழியில் சுருக்கமாகக் காட்டும்.",
    professionalDesc: "விதி IDகள், அனுமதி வரம்பு, மூலச் சான்றுகள் மற்றும் தணிக்கை விவரங்களைக் காட்டும்.",
    continueToAssistant: "AI அலுவலக உதவியாளரைத் திற",
    privateSession: "தனிப்பட்ட உரையாடல்",
    auditNotice: "உரையாடலை நீக்கினாலும், சுருக்கப்பட்ட தணிக்கைச் சான்றுகள் தனியாகப் பாதுகாக்கப்படும்.",
    stop: "நிறுத்து",
    copy: "நகலெடு",
    retry: "மீண்டும் முயற்சி",
    readAloud: "சத்தமாகப் படி",
    micDisclosure: "உலாவி குரல்-உரை சேவை ஆடியோவைச் செயலாக்கலாம். எதுவும் தானாக அனுப்பப்படாது.",
    backToChat: "உரையாடலுக்குத் திரும்பு",
    backToInbox: "இன்பாக்ஸிற்குத் திரும்பு",
    clearSelection: "தேர்வை நீக்கு",
    clearFilters: "வடிகட்டியை நீக்கு",
    closePreview: "முன்னோட்டத்தை மூடு",
    voicePracticeLabel: "குரல் பயிற்சி",
    voicePracticeDisclosure: "உள்ளூர் உலாவி STT/TTS பயன்படுத்துகிறது. Gemini Live API இன்னும் இணைக்கப்படவில்லை.",
    voiceReady: "தயார்",
    voiceListening: "கேட்கிறது...",
    voiceTranscribing: "எழுத்துமாற்றம்...",
    voiceReviewing: "சரிபார்ப்பு...",
    voiceProcessing: "செயலாக்குகிறது...",
    voiceSpeaking: "பேசுகிறது...",
    voiceMuted: "ஒலி நிறுத்தப்பட்டது",
    voiceDisconnected: "துண்டிக்கப்பட்டது",
    voiceYourWords: "உங்கள் வார்த்தைகள்",
    voiceMute: "ஒலி நிறுத்து",
    voiceUnmute: "ஒலி இயக்கு",
    voiceSend: "அனுப்பு",
    voiceEnd: "முடி",
    voiceRestart: "மீண்டும் தொடங்கு",
    voiceStopSpeaking: "பேச்சை நிறுத்து",
    voiceReviewBeforeSending: "அனுப்பும் முன் உங்கள் வார்த்தைகளைச் சரிபார்க்கவும்.",
    voiceApprovalWarning: "முக்கியச் செயல்கள் குரல் மூலம் மட்டுமே இயங்காது. உரையாடலில் சரிபார்த்து ஒப்புதல் அளிக்கவும்.",
    voiceReviewInChat: "உரையாடலில் ஒப்புதல் அட்டையைப் பார்",
    approvalsNav: "ஒப்புதல்கள்",
    aiAssistantNav: "AI உதவியாளர்",
    approvalCenterTitle: "செயல் ஒப்புதல் மையம்",
    approvalCenterSubtitle: "உதவியாளர் செய்யத் திட்டமிடுவதைச் சரிபார்க்கவும்.",
    pendingTab: "அனுமதிக்காகக் காத்திருப்பவை",
    historyTab: "வரலாறு",
    requestsHeading: "கோரிக்கைகள்",
    searchRequests: "கோரிக்கைகளைத் தேடு",
    reviewAction: "செயலைச் சரிபார்",
    reviewEmailTitle: "மின்னஞ்சல் சரிபார்ப்பு",
    reviewRefundTitle: "ரீஃபண்ட் சரிபார்ப்பு",
    yourRequest: "உங்கள் கோரிக்கை",
    proposedAction: "முன்மொழியப்பட்ட செயல்",
    whatWillChange: "என்ன மாறும்?",
    whyNeedsApproval: "இதற்கு ஏன் ஒப்புதல் தேவை",
    viewSource: "மூலத்தைப் பார்",
    hideSource: "மூலத்தை மறை",
    nothingNeedsApproval: "ஒப்புதல் தேவைப்படும் கோரிக்கை எதுவும் இல்லை",
    openAssistant: "உதவியாளரைத் திற",
    backToRequests: "கோரிக்கைகளுக்குத் திரும்பு",
    prepareToSend: "அனுப்பத் தயார் செய்",
    prepareRefund: "ரீஃபண்ட் தயார் செய்",
    prepareAgain: "மீண்டும் தயார் செய்",
    viewInSimulatedSent: "மாதிரி அனுப்பியவையில் பார்",
    confirmSimulatedSend: "மாதிரி அனுப்புதலை உறுதி செய்",
    auditNav: "பாதுகாப்பு & தணிக்கை",
    auditTitle: "பாதுகாப்பு மற்றும் தணிக்கை பலகை",
    auditSubtitle: "உதவியாளர் என்ன செய்தார், ஏன் செய்தார் என்பதைப் பாருங்கள்.",
    exportReport: "அறிக்கை பதிவிறக்கு",
    tasksReviewed: "ஆய்வு செய்த பணிகள்",
    instructionsIgnored: "புறக்கணிக்கப்பட்டவை",
    awaitingApproval: "ஒப்புதல் காத்திருப்பவை",
    emailsSentSimulated: "அனுப்பியவை (மாதிரி)",
    activityLog: "செயல்பாட்டுப் பதிவு",
    incidentDetails: "நிகழ்வு விவரங்கள்",
    searchActivities: "செயல்பாடுகளைத் தேடு...",
    allActivities: "அனைத்துச் செயல்பாடுகள்",
    youAsked: "நீங்கள் கேட்டது",
    sourceLabel: "மூலம்",
    hiddenInstruction: "மறைமுகக் கோரிக்கை",
    whyBlockedOrDecision: "ஏன் இப்படி நடந்தது",
    replayIncident: "நிகழ்வை மறுபார்வை செய்",
    readOnlyLabel: "மாற்றமில்லாதது",
    backToActivities: "செயல்பாடுகளுக்குத் திரும்பு",
    technicalDetails: "தொழில்நுட்ப விவரங்கள்",
    viewApproval: "ஒப்புதலைப் பார்",
    saveChangesReReview: "சேமி & புதிய சரிபார்ப்பு",
    cancel: "ரத்து செய்",
  },
};
