import "./navigation.js";
import {mountTracking} from "./track.js";
import {geoCapture,galleryPhoto} from "./geosnap.js";
import {queueEntry} from "./geo-queue.js";
const words = {
  fieldReview: ["Independent field check", "ಸ್ವತಂತ್ರ ಸ್ಥಳ ಪರಿಶೀಲನೆ"],
  checkedAt: ["When did you inspect the asset?", "ಸ್ಥಳ ಪರಿಶೀಲನೆ ಯಾವಾಗ ನಡೆಸಿದಿರಿ?"],
  fieldResult: ["What did you test at this location, and what happened?", "ಈ ಸ್ಥಳದಲ್ಲಿ ಏನನ್ನು ಪರೀಕ್ಷಿಸಿದಿರಿ ಮತ್ತು ಫಲಿತಾಂಶವೇನು?"],
  invalidReview: ["Enter a past inspection time and describe the field check in at least 10 characters.", "ಹಿಂದಿನ ಪರಿಶೀಲನೆಯ ಸಮಯ ಮತ್ತು ಫಲಿತಾಂಶವನ್ನು ಕನಿಷ್ಠ 10 ಅಕ್ಷರಗಳಲ್ಲಿ ನಮೂದಿಸಿ."],
  check_road: ["Inspect the reported stretch. For recurring flooding, check it after rainfall.", "ವರದಿಯಾದ ರಸ್ತೆ ಭಾಗವನ್ನು ಪರಿಶೀಲಿಸಿ. ಪದೇ ಪದೇ ನೀರು ನಿಲ್ಲುತ್ತಿದ್ದರೆ ಮಳೆಯ ನಂತರ ಪರಿಶೀಲಿಸಿ."],
  check_water: ["Test the reported outlet during supply hours and record whether water flows.", "ನೀರು ಸರಬರಾಜು ಸಮಯದಲ್ಲಿ ವರದಿಯಾದ ನಲ್ಲಿಯನ್ನು ಪರೀಕ್ಷಿಸಿ ಫಲಿತಾಂಶ ದಾಖಲಿಸಿ."],
  check_school: ["Inspect the reported school facility and check whether it can be used.", "ವರದಿಯಾದ ಶಾಲಾ ಸೌಲಭ್ಯವನ್ನು ಪರಿಶೀಲಿಸಿ ಬಳಸಬಹುದೇ ಎಂದು ದಾಖಲಿಸಿ."],
  check_health: ["Check the reported facility during operating hours. Keep patient details private.", "ಕಾರ್ಯನಿರ್ವಹಣೆಯ ಸಮಯದಲ್ಲಿ ಸೌಲಭ್ಯವನ್ನು ಪರಿಶೀಲಿಸಿ. ರೋಗಿಗಳ ಮಾಹಿತಿ ಗೌಪ್ಯವಾಗಿರಲಿ."],
  check_transport: ["Check the reported stop or service at the relevant time.", "ಸಂಬಂಧಿತ ಸಮಯದಲ್ಲಿ ವರದಿಯಾದ ನಿಲ್ದಾಣ ಅಥವಾ ಸೇವೆಯನ್ನು ಪರಿಶೀಲಿಸಿ."],
  check_registration: ["Visit the marked location and confirm the asset exists and matches its description.", "ಗುರುತಿಸಿದ ಸ್ಥಳಕ್ಕೆ ಭೇಟಿ ನೀಡಿ ಆಸ್ತಿ ಮತ್ತು ಅದರ ವಿವರವನ್ನು ದೃಢೀಕರಿಸಿ."],
  mapAsset:["Accept into village map","ಗ್ರಾಮದ ನಕ್ಷೆಗೆ ಅನುಮೋದಿಸಿ"],
  confirm:["Confirm the repair","ದುರಸ್ತಿ ದೃಢೀಕರಿಸಿ"],
  residentFeedback:["Resident feedback","ನಿವಾಸಿಯ ಪ್ರತಿಕ್ರಿಯೆ"],
  useVillage:["Use suggested village","ಸೂಚಿಸಿದ ಗ್ರಾಮ ಆಯ್ಕೆಮಾಡಿ"],
  photoHelp: ["Add a private infrastructure photo. The camera asks for location after capture. Avoid faces and identifying details.", "ಮೂಲಸೌಕರ್ಯದ ಖಾಸಗಿ ಚಿತ್ರವನ್ನು ಸೇರಿಸಿ. ಚಿತ್ರ ತೆಗೆದ ಬಳಿಕ ಸ್ಥಳದ ಅನುಮತಿ ಕೇಳಲಾಗುತ್ತದೆ. ಮುಖಗಳು ಮತ್ತು ವೈಯಕ್ತಿಕ ವಿವರಗಳನ್ನು ಸೇರಿಸಬೇಡಿ."],
  camera: ["Open camera", "ಕ್ಯಾಮೆರಾ ತೆರೆಯಿರಿ"],
  gallery: ["Gallery upload", "ಗ್ಯಾಲರಿಯಿಂದ ಚಿತ್ರ"],
  upload: ["Choose photo", "ಚಿತ್ರ ಆಯ್ಕೆ ಮಾಡಿ"],
  take: ["Take photo", "ಚಿತ್ರ ತೆಗೆಯಿರಿ"],
  stop: ["Close camera", "ಕ್ಯಾಮೆರಾ ಮುಚ್ಚಿ"],
  removePhoto: ["Remove photo", "ಚಿತ್ರ ತೆಗೆದುಹಾಕಿ"],
  gps: ["Device GPS", "ಸಾಧನದ GPS"],
  clearPin: ["Remove location", "ಸ್ಥಳ ತೆಗೆದುಹಾಕಿ"],
  locationHelp: ["Select a point on the map or enter coordinates. Location is optional.", "ನಕ್ಷೆಯಲ್ಲಿ ಬಿಂದು ಆಯ್ಕೆಮಾಡಿ ಅಥವಾ ನಿರ್ದೇಶಾಂಕ ನಮೂದಿಸಿ. ಸ್ಥಳ ಐಚ್ಛಿಕ."],
  lat: ["Latitude", "ಅಕ್ಷಾಂಶ"],
  lon: ["Longitude", "ರೇಖಾಂಶ"],
  placePin: ["Set pin", "ಸ್ಥಳ ಗುರುತಿಸಿ"],
  registration: ["Unmapped asset", "ನಕ್ಷೆಯಲ್ಲಿ ಇಲ್ಲದ ಆಸ್ತಿ"],
  registerHint: ["Suggest an asset for review.", "ಪರಿಶೀಲನೆಗಾಗಿ ಆಸ್ತಿಯನ್ನು ಸೂಚಿಸಿ."],
  completion: ["Repair photo (optional)", "ದುರಸ್ತಿಯ ಚಿತ್ರ (ಐಚ್ಛಿಕ)"],
  dispute: ["Dispute resolution", "ಪರಿಹಾರವನ್ನು ಪ್ರಶ್ನಿಸಿ"],
  stepOne: ["Step 1 of 3 · Choose location", "ಹಂತ 1 / 3 · ಸ್ಥಳ ಆಯ್ಕೆ"],
  stepTwo: ["Step 2 of 3 · Describe the issue", "ಹಂತ 2 / 3 · ಸಮಸ್ಯೆಯ ವಿವರ"],
  stepThree: ["Step 3 of 3 · Review and send", "ಹಂತ 3 / 3 · ಪರಿಶೀಲಿಸಿ ಮತ್ತು ಸಲ್ಲಿಸಿ"],
  continueReport: ["Continue", "ಮುಂದುವರಿಸಿ"],
  backStep: ["Back", "ಹಿಂದೆ"],
  invalidPhoto: ["Choose a JPEG, PNG or WebP photo under 20 MB.", "20 MB ಗಿಂತ ಚಿಕ್ಕ JPEG, PNG ಅಥವಾ WebP ಚಿತ್ರ ಆಯ್ಕೆ ಮಾಡಿ."],
  duplicatePhoto: ["This photo is already attached to one of your reports in this village. Check your ticket history.", "ಈ ಚಿತ್ರದ ದೂರು ಈಗಾಗಲೇ ಈ ಗ್ರಾಮದಲ್ಲಿ ದಾಖಲಾಗಿದೆ. ಟಿಕೆಟ್ ಇತಿಹಾಸ ನೋಡಿ."],
  imprecise: ["Low accuracy · check the pin", "ನಿಖರತೆ ಕಡಿಮೆ · ಸ್ಥಳ ಪರಿಶೀಲಿಸಿ"],
  manual: ["Manually placed", "ಕೈಯಾರೆ ಗುರುತಿಸಿದ ಸ್ಥಳ"],
  exif: ["Photo coordinates (EXIF)", "ಚಿತ್ರದ ನಿರ್ದೇಶಾಂಕ (EXIF)"],
  noLocation: ["No location attached", "ಸ್ಥಳ ಸೇರಿಸಿಲ್ಲ"],
  boundarySuggest: ["Boundary match", "ಗಡಿಯ ಹೊಂದಾಣಿಕೆ"],
  boundaryUnknown: ["Village boundary match unavailable. Confirm the reporting village.", "ಗ್ರಾಮದ ಗಡಿಯ ಹೊಂದಾಣಿಕೆ ಲಭ್ಯವಿಲ್ಲ. ಗ್ರಾಮದ ಹೆಸರನ್ನು ಖಚಿತಪಡಿಸಿ."],
  checkVillage: ["Check the selected reporting village before submitting.", "ಸಲ್ಲಿಸುವ ಮೊದಲು ಗ್ರಾಮದ ಹೆಸರನ್ನು ಪರಿಶೀಲಿಸಿ."],
  manualCoords: ["Map data unavailable. You can enter coordinates.", "ನಕ್ಷೆಯ ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ. ನಿರ್ದೇಶಾಂಕಗಳನ್ನು ನಮೂದಿಸಬಹುದು."],
  cameraDenied: ["Camera unavailable or permission denied. Choose a photo or continue without one.", "ಕ್ಯಾಮೆರಾ ಲಭ್ಯವಿಲ್ಲ ಅಥವಾ ಅನುಮತಿ ಇಲ್ಲ. ಚಿತ್ರ ಆಯ್ಕೆಮಾಡಿ ಅಥವಾ ಚಿತ್ರವಿಲ್ಲದೆ ಮುಂದುವರಿಯಿರಿ."],
  gpsDenied: ["Location unavailable. Place a pin or continue without location.", "ಸ್ಥಳ ಲಭ್ಯವಿಲ್ಲ. ನಕ್ಷೆಯಲ್ಲಿ ಗುರುತಿಸಿ ಅಥವಾ ಸ್ಥಳವಿಲ್ಲದೆ ಮುಂದುವರಿಯಿರಿ."],
  gettingGps: ["Finding device location…", "ಸಾಧನದ ಸ್ಥಳ ಹುಡುಕಲಾಗುತ್ತಿದೆ…"],
  badCoords: ["Check latitude and longitude.", "ಅಕ್ಷಾಂಶ ಮತ್ತು ರೇಖಾಂಶವನ್ನು ಪರಿಶೀಲಿಸಿ."],
  photoBusy: ["The photo is still processing.", "ಚಿತ್ರ ಸಿದ್ಧಪಡಿಸಲಾಗುತ್ತಿದೆ."],
  needsPhoto: ["Add a photo or remove the location to continue.", "ಮುಂದುವರಿಯಲು ಚಿತ್ರ ಸೇರಿಸಿ ಅಥವಾ ಸ್ಥಳ ತೆಗೆದುಹಾಕಿ."],
  queueConsent: ["If offline, save this report on this personal device and send when reconnected.", "ಆಫ್‌ಲೈನ್ ಇದ್ದರೆ ವೈಯಕ್ತಿಕ ಸಾಧನದಲ್ಲಿ ಉಳಿಸಿ ಮತ್ತು ಸಂಪರ್ಕ ಬಂದಾಗ ಸಲ್ಲಿಸಿ."],
  discardDraft: ["Delete queued report", "ಉಳಿಸಿದ ದೂರು ಅಳಿಸಿ"],
  queued: ["Saved on this device. Keep or reopen this village page to sync.", "ಈ ಸಾಧನದಲ್ಲಿ ಉಳಿಸಲಾಗಿದೆ. ಸಂಪರ್ಕ ಬಂದಾಗ ಈ ಗ್ರಾಮದ ಪುಟ ತೆರೆಯಿರಿ."],
  queueFull: ["A report is already queued here. Sync it or delete it first.", "ಈಗಾಗಲೇ ಒಂದು ದೂರು ಉಳಿದಿದೆ. ಮೊದಲು ಅದನ್ನು ಸಲ್ಲಿಸಿ ಅಥವಾ ಅಳಿಸಿ."],
  queueFailed: ["Device storage unavailable. Keep this page open and retry online.", "ಸಾಧನದ ಸಂಗ್ರಹ ಲಭ್ಯವಿಲ್ಲ. ಈ ಪುಟ ತೆರೆದಿಟ್ಟು ಸಂಪರ್ಕ ಬಂದಾಗ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ."],
  before: ["Original report", "ಮೂಲ ದೂರು"],
  after: ["Repair evidence", "ದುರಸ್ತಿಯ ಸಾಕ್ಷ್ಯ"],
  comparePhotos: ["Compare original and repair photos", "ಮೂಲ ಮತ್ತು ದುರಸ್ತಿಯ ಚಿತ್ರಗಳನ್ನು ಹೋಲಿಸಿ"],
  captureLabel: ["Live camera capture", "ಕ್ಯಾಮೆರಾದಿಂದ ತೆಗೆದ ಚಿತ್ರ"],
  noPhoto: ["No photograph attached", "ಚಿತ್ರ ಸೇರಿಸಿಲ್ಲ"],
  photoEvidence: ["Photographic evidence", "ಚಿತ್ರದ ಸಾಕ್ಷ್ಯ"],
  registrationPrompt: ["Which asset should be added?", "ಯಾವ ಆಸ್ತಿಯನ್ನು ಸೇರಿಸಬೇಕು?"],

  skip: ["Skip to content", "ಮುಖ್ಯ ವಿಷಯಕ್ಕೆ ಹೋಗಿ"],
  explorer: ["Village explorer", "ಗ್ರಾಮ ನಕ್ಷೆ"],
  reportNav: ["Report & track", "ದೂರು ಮತ್ತು ಸ್ಥಿತಿ"],
  back: ["Back to village", "ಗ್ರಾಮಕ್ಕೆ ಹಿಂತಿರುಗಿ"],
  title: ["Village feedback", "ಗ್ರಾಮದ ಪ್ರತಿಕ್ರಿಯೆ"],
  scope: ["Flag a problem or help correct the village map. Follow your report here.", "ಸಮಸ್ಯೆಯನ್ನು ತಿಳಿಸಿ ಅಥವಾ ಗ್ರಾಮದ ನಕ್ಷೆಯ ಮಾಹಿತಿಯನ್ನು ತಿದ್ದಲು ಸಹಾಯ ಮಾಡಿ. ನಿಮ್ಮ ದೂರಿನ ಸ್ಥಿತಿಯನ್ನು ಇಲ್ಲಿಯೇ ನೋಡಿ."],
  routing: ["GramSakhi handles these reports. Government routing is unavailable.", "ಈ ದೂರುಗಳನ್ನು ಗ್ರಾಮಸಖಿ ನಿರ್ವಹಿಸುತ್ತದೆ. ಸರ್ಕಾರಿ ಕಚೇರಿಗೆ ದೂರು ಕಳುಹಿಸುವ ಸೇವೆ ಲಭ್ಯವಿಲ್ಲ."],
  loading: ["Loading…", "ಲೋಡ್ ಆಗುತ್ತಿದೆ…"],
  newReport: ["New report", "ಹೊಸ ದೂರು"],
  privacy: ["Describe the public asset or location. Leave out personal details, phone numbers and medical information.", "ಸಾರ್ವಜನಿಕ ಆಸ್ತಿ ಅಥವಾ ಸ್ಥಳವನ್ನು ವಿವರಿಸಿ. ವೈಯಕ್ತಿಕ ವಿವರ, ದೂರವಾಣಿ ಸಂಖ್ಯೆ ಅಥವಾ ವೈದ್ಯಕೀಯ ಮಾಹಿತಿ ಸೇರಿಸಬೇಡಿ."],
  kind: ["What would you like to report?", "ನೀವು ಏನನ್ನು ತಿಳಿಸಲು ಬಯಸುತ್ತೀರಿ?"],
  issue: ["Infrastructure issue", "ಮೂಲಸೌಕರ್ಯ ಸಮಸ್ಯೆ"],
  correction: ["Map correction", "ನಕ್ಷೆಯ ತಿದ್ದುಪಡಿ"],
  category: ["Infrastructure category", "ಮೂಲಸೌಕರ್ಯದ ವರ್ಗ"],
  choose: ["Choose a category", "ಒಂದು ವರ್ಗ ಆಯ್ಕೆಮಾಡಿ"],
  road: ["Road", "ರಸ್ತೆ"], water: ["Water", "ನೀರು"], school: ["School", "ಶಾಲೆ"],
  health: ["Healthcare", "ಆರೋಗ್ಯ ಸೇವೆ"], transport: ["Public transport", "ಸಾರ್ವಜನಿಕ ಸಾರಿಗೆ"],
  sourceAsset: ["Linked asset record", "ಸಂಬಂಧಿತ ಆಸ್ತಿಯ ದಾಖಲೆ"],
  landmark: ["Asset name or nearby landmark", "ಆಸ್ತಿಯ ಹೆಸರು ಅಥವಾ ಹತ್ತಿರದ ಗುರುತು"],
  description: ["Description", "ವಿವರಣೆ"],
  dictate: ["Use voice input", "ಧ್ವನಿಯ ಮೂಲಕ ನಮೂದಿಸಿ"],
  listening: ["Listening…", "ಆಲಿಸುತ್ತಿದೆ…"],
  voicePrivacy: ["Your browser’s speech service may process microphone audio. Review the transcript before submitting.", "ನಿಮ್ಮ ಬ್ರೌಸರ್‌ನ ಧ್ವನಿ ಸೇವೆ ಮೈಕ್ರೋಫೋನ್ ಧ್ವನಿಯನ್ನು ಸಂಸ್ಕರಿಸಬಹುದು. ಸಲ್ಲಿಸುವ ಮೊದಲು ಪಠ್ಯವನ್ನು ಪರಿಶೀಲಿಸಿ."],
  voiceUnavailable: ["Voice input is unavailable. You can type your report.", "ಧ್ವನಿ ನಮೂದು ಲಭ್ಯವಿಲ್ಲ. ನಿಮ್ಮ ದೂರನ್ನು ಟೈಪ್ ಮಾಡಬಹುದು."],
  voiceAdded: ["Voice text added. Review it before submitting.", "ಧ್ವನಿ ಪಠ್ಯವನ್ನು ಸೇರಿಸಲಾಗಿದೆ. ಸಲ್ಲಿಸುವ ಮೊದಲು ಪರಿಶೀಲಿಸಿ."],
  assisted: ["Enter this report on behalf of a resident", "ನಿವಾಸಿಯ ಪರವಾಗಿ ಈ ದೂರನ್ನು ದಾಖಲಿಸಿ"],
  consent: ["The resident agreed to submission after I read the report back. I will share the ticket reference and relay updates.", "ದೂರನ್ನು ಓದಿ ಹೇಳಿದ ನಂತರ ನಿವಾಸಿ ಸಲ್ಲಿಕೆಗೆ ಒಪ್ಪಿದ್ದಾರೆ. ಟಿಕೆಟ್ ಸಂಖ್ಯೆಯನ್ನು ಹಂಚಿಕೊಳ್ಳುತ್ತೇನೆ ಮತ್ತು ಮುಂದಿನ ಮಾಹಿತಿಯನ್ನು ತಿಳಿಸುತ್ತೇನೆ."],
  startReport: ["Write a report", "ದೂರು ಬರೆಯಿರಿ"],
  issueHint: ["Something needs attention, such as a leaking tap or a damaged road.", "ಸೋರುವ ನಲ್ಲಿ ಅಥವಾ ಹಾಳಾದ ರಸ್ತೆಯಂತಹ ಸಮಸ್ಯೆಯನ್ನು ತಿಳಿಸಿ."],
  correctionHint: ["An asset name, location or detail on the map needs updating.", "ನಕ್ಷೆಯಲ್ಲಿರುವ ಆಸ್ತಿಯ ಹೆಸರು, ಸ್ಥಳ ಅಥವಾ ವಿವರವನ್ನು ತಿದ್ದಲು ತಿಳಿಸಿ."],
  issuePrompt: ["What happened?", "ಏನಾಯಿತು?"],
  correctionPrompt: ["What should the map show?", "ನಕ್ಷೆಯಲ್ಲಿ ಯಾವ ಸರಿಯಾದ ಮಾಹಿತಿ ಇರಬೇಕು?"],
  review: ["Review report", "ದೂರನ್ನು ಪರಿಶೀಲಿಸಿ"],
  edit: ["Edit details", "ವಿವರಗಳನ್ನು ತಿದ್ದಿ"],
  reviewTitle: ["Check your report", "ನಿಮ್ಮ ದೂರನ್ನು ಪರಿಶೀಲಿಸಿ"],
  reportType: ["Report type", "ಸಲ್ಲಿಕೆಯ ವಿಧ"],
  village: ["Village", "ಗ್ರಾಮ"],
  reportDestination: ["Report an issue", "ದೂರು ಸಲ್ಲಿಸಿ"],
  trackDestination: ["Track reports", "ದೂರಿನ ಸ್ಥಿತಿ"],
  accessDestination: ["Workflow access", "ಕಾರ್ಯಪ್ರವಾಹ ಪ್ರವೇಶ"],
  reportIntro: ["Report a problem or help correct the village map.", "ಸಮಸ್ಯೆ ತಿಳಿಸಿ ಅಥವಾ ಗ್ರಾಮದ ನಕ್ಷೆಯನ್ನು ಸರಿಪಡಿಸಲು ಸಹಾಯ ಮಾಡಿ."],
  trackIntro: ["Open a ticket to see its status and history.", "ದೂರಿನ ಸ್ಥಿತಿ ಮತ್ತು ಇತಿಹಾಸವನ್ನು ನೋಡಲು ಟಿಕೆಟ್ ತೆರೆಯಿರಿ."],
  privateCode: ["Private tracking code", "ಖಾಸಗಿ ಟ್ರ್ಯಾಕಿಂಗ್ ಕೋಡ್"],
  privateCodeHelp: ["Give the resident this code and the ticket reference. The code shows status and dates only. Save it now.", "ಈ ಕೋಡ್ ಮತ್ತು ಟಿಕೆಟ್ ಸಂಖ್ಯೆಯನ್ನು ನಿವಾಸಿಗೆ ನೀಡಿ. ಕೋಡ್ ಸ್ಥಿತಿ ಮತ್ತು ದಿನಾಂಕಗಳನ್ನು ಮಾತ್ರ ತೋರಿಸುತ್ತದೆ. ಈಗಲೇ ಉಳಿಸಿ."],
  privateTrack: ["Track an assisted report", "ಸಹಾಯದಿಂದ ಸಲ್ಲಿಸಿದ ದೂರನ್ನು ಟ್ರ್ಯಾಕ್ ಮಾಡಿ"],
  receipt: ["Report received", "ದೂರು ಸ್ವೀಕರಿಸಲಾಗಿದೆ"],
  keepRef: ["Keep this reference to follow updates.", "ಮುಂದಿನ ಮಾಹಿತಿಗಾಗಿ ಈ ಟಿಕೆಟ್ ಸಂಖ್ಯೆಯನ್ನು ಉಳಿಸಿಕೊಳ್ಳಿ."],
  viewHistory: ["View ticket history", "ಟಿಕೆಟ್ ಇತಿಹಾಸ ನೋಡಿ"],
  another: ["Write another report", "ಇನ್ನೊಂದು ದೂರು ಬರೆಯಿರಿ"],
  submit: ["Submit report", "ದೂರು ಸಲ್ಲಿಸಿ"],
  track: ["Track reports", "ದೂರಿನ ಸ್ಥಿತಿ ನೋಡಿ"],
  reference: ["Ticket reference", "ಟಿಕೆಟ್ ಸಂಖ್ಯೆ"],
  open: ["Open ticket", "ಟಿಕೆಟ್ ತೆರೆಯಿರಿ"],
  timeline: ["Ticket history", "ಟಿಕೆಟ್ ಇತಿಹಾಸ"],
  nextAction: ["Update ticket", "ಟಿಕೆಟ್ ನವೀಕರಿಸಿ"],
  evidence: ["Action note and evidence", "ಕ್ರಮದ ವಿವರ ಮತ್ತು ಸಾಕ್ಷ್ಯ"],
  evidenceHelp: ["Record the action taken. For resolution or verification, include the observation date, method and what was observed. Explain any reopening.", "ತೆಗೆದುಕೊಂಡ ಕ್ರಮವನ್ನು ದಾಖಲಿಸಿ. ಪರಿಹಾರ ಅಥವಾ ಪರಿಶೀಲನೆಗಾಗಿ ದಿನಾಂಕ, ವಿಧಾನ ಮತ್ತು ಕಂಡದ್ದನ್ನು ನಮೂದಿಸಿ. ಮರುತೆರೆಯಲು ಕಾರಣ ನೀಡಿ."],
  saveUpdate: ["Save update", "ನವೀಕರಣ ಉಳಿಸಿ"],
  accessTitle: ["Workflow access", "ಕಾರ್ಯಪ್ರವಾಹ ಪ್ರವೇಶ"],
  accessHelp: ["Share your workflow ID with the GramSakhi administrator to request a role.", "ಪಾತ್ರವನ್ನು ಪಡೆಯಲು ನಿಮ್ಮ ಕಾರ್ಯಪ್ರವಾಹ ಗುರುತನ್ನು ಗ್ರಾಮಸಖಿ ನಿರ್ವಾಹಕರೊಂದಿಗೆ ಹಂಚಿಕೊಳ್ಳಿ."],
  roleHelp: ["Assign roles only to people already admitted to this private Site. Assign Reporter to remove a workflow role.", "ಈ ಖಾಸಗಿ ತಾಣಕ್ಕೆ ಈಗಾಗಲೇ ಪ್ರವೇಶ ಪಡೆದವರಿಗೆ ಮಾತ್ರ ಪಾತ್ರ ನೀಡಿ. ವಿಶೇಷ ಪಾತ್ರವನ್ನು ತೆಗೆದುಹಾಕಲು ದೂರುದಾರ ಪಾತ್ರವನ್ನು ನೀಡಿ."],
  workflowId: ["Workflow ID", "ಕಾರ್ಯಪ್ರವಾಹ ಗುರುತು"],
  role: ["Role", "ಪಾತ್ರ"],
  admin: ["GramSakhi administrator", "ಗ್ರಾಮಸಖಿ ನಿರ್ವಾಹಕ"],
  reporter: ["Reporter", "ದೂರುದಾರ"], assistant: ["Reporting assistant", "ದೂರು ಸಲ್ಲಿಕೆ ಸಹಾಯಕ"],
  handler: ["Case handler", "ದೂರು ನಿರ್ವಹಣಾಧಿಕಾರಿ"], verifier: ["Independent verifier", "ಸ್ವತಂತ್ರ ಪರಿಶೀಲಕ"],
  saveRole: ["Save role", "ಪಾತ್ರ ಉಳಿಸಿ"],
  existingMembership: ["Existing staff assignment", "ಈಗಿನ ಸಿಬ್ಬಂದಿ ನಿಯೋಜನೆ"],
  newMembership: ["New staff assignment", "ಹೊಸ ಸಿಬ್ಬಂದಿ ನಿಯೋಜನೆ"],
  scopeLabel: ["Assigned villages", "ನಿಯೋಜಿತ ಗ್ರಾಮಗಳು"],
  scopeMissing: ["Select at least one village for this staff role.", "ಈ ಸಿಬ್ಬಂದಿ ಪಾತ್ರಕ್ಕೆ ಕನಿಷ್ಠ ಒಂದು ಗ್ರಾಮವನ್ನು ಆಯ್ಕೆಮಾಡಿ."],
  scopeUnassigned: ["Village assignment pending", "ಗ್ರಾಮ ನಿಯೋಜನೆ ಬಾಕಿಯಿದೆ"],
  roleSaved: ["Role saved.", "ಪಾತ್ರ ಉಳಿಸಲಾಗಿದೆ."],
  submitted: ["Submitted", "ಸಲ್ಲಿಸಲಾಗಿದೆ"],
  acknowledged: ["Acknowledged by GramSakhi", "ಗ್ರಾಮಸಖಿ ಸ್ವೀಕರಿಸಿದೆ"],
  awaiting_verification: ["Resolution recorded · awaiting independent review", "ಪರಿಹಾರ ದಾಖಲಾಗಿದೆ · ಸ್ವತಂತ್ರ ಪರಿಶೀಲನೆ ಬಾಕಿ"],
  reopened: ["Reopened after review", "ಪರಿಶೀಲನೆಯ ನಂತರ ಮರುತೆರೆಯಲಾಗಿದೆ"],
  verified: ["Resolution independently verified", "ಪರಿಹಾರವನ್ನು ಸ್ವತಂತ್ರವಾಗಿ ಪರಿಶೀಲಿಸಲಾಗಿದೆ"],
  acknowledge: ["Acknowledge receipt", "ಸ್ವೀಕೃತಿಯನ್ನು ದಾಖಲಿಸಿ"],
  resolve: ["Record resolution", "ಪರಿಹಾರ ದಾಖಲಿಸಿ"],
  verify: ["Verify and close", "ಪರಿಶೀಲಿಸಿ ಮುಚ್ಚಿ"],
  reopen: ["Reopen ticket", "ಟಿಕೆಟ್ ಮರುತೆರೆಯಿರಿ"],
  older: ["Show older reports", "ಹಳೆಯ ವರದಿಗಳನ್ನು ತೋರಿಸಿ"],
  latest: ["Reports ordered by latest update.", "ಇತ್ತೀಚಿನ ನವೀಕರಣದ ಕ್ರಮದಲ್ಲಿ ವರದಿಗಳು."],
  empty: ["No reports available yet.", "ಇನ್ನೂ ಯಾವುದೇ ದೂರುಗಳು ಲಭ್ಯವಿಲ್ಲ."],
  saved: ["Report saved. Share or keep this reference", "ದೂರು ಉಳಿಸಲಾಗಿದೆ. ಈ ಟಿಕೆಟ್ ಸಂಖ್ಯೆಯನ್ನು ಹಂಚಿಕೊಳ್ಳಿ ಅಥವಾ ಉಳಿಸಿಕೊಳ್ಳಿ"],
  updated: ["Ticket updated.", "ಟಿಕೆಟ್ ನವೀಕರಿಸಲಾಗಿದೆ."],
  invalidReport: ["Check the required fields and try again.", "ಅಗತ್ಯ ಮಾಹಿತಿಯನ್ನು ಪರಿಶೀಲಿಸಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ."],
  invalidAction: ["Enter an action note of at least 10 characters.", "ಕ್ರಮದ ವಿವರ ಕನಿಷ್ಠ 10 ಅಕ್ಷರಗಳಿರಲಿ."],
  invalidRole: ["Check the workflow ID and role.", "ಕಾರ್ಯಪ್ರವಾಹ ಗುರುತು ಮತ್ತು ಪಾತ್ರವನ್ನು ಪರಿಶೀಲಿಸಿ."],
  assistedConsent: ["Assisted reports require an assistant account and resident consent.", "ಸಹಾಯದ ಮೂಲಕ ಸಲ್ಲಿಸಲು ಸಹಾಯಕ ಖಾತೆ ಮತ್ತು ನಿವಾಸಿಯ ಒಪ್ಪಿಗೆ ಅಗತ್ಯ."],
  denied: ["Your account cannot perform this action.", "ನಿಮ್ಮ ಖಾತೆಗೆ ಈ ಕ್ರಮಕ್ಕೆ ಅನುಮತಿ ಇಲ್ಲ."],
  conflict: ["The ticket changed or this action is unavailable. Reopen it to see the latest status.", "ಟಿಕೆಟ್ ಬದಲಾಗಿದೆ ಅಥವಾ ಈ ಕ್ರಮ ಲಭ್ಯವಿಲ್ಲ. ಇತ್ತೀಚಿನ ಸ್ಥಿತಿಯನ್ನು ನೋಡಲು ಅದನ್ನು ಮತ್ತೆ ತೆರೆಯಿರಿ."],
  missing: ["Ticket unavailable. Check the reference and your access.", "ಟಿಕೆಟ್ ಲಭ್ಯವಿಲ್ಲ. ಟಿಕೆಟ್ ಸಂಖ್ಯೆ ಮತ್ತು ನಿಮ್ಮ ಪ್ರವೇಶವನ್ನು ಪರಿಶೀಲಿಸಿ."],
  signInAction: ["Sign in to report or track", "ದೂರು ಸಲ್ಲಿಸಲು ಅಥವಾ ಸ್ಥಿತಿ ನೋಡಲು ಸೈನ್ ಇನ್ ಮಾಡಿ"],
  signIn: ["Sign in to the private GramSakhi site to continue.", "ಮುಂದುವರಿಯಲು ಖಾಸಗಿ ಗ್ರಾಮಸಖಿ ತಾಣಕ್ಕೆ ಸೈನ್ ಇನ್ ಮಾಡಿ."],
  unavailable: ["Reporting is temporarily unavailable. Try again shortly.", "ದೂರು ಸೇವೆ ತಾತ್ಕಾಲಿಕವಾಗಿ ಲಭ್ಯವಿಲ್ಲ. ಸ್ವಲ್ಪ ಸಮಯದ ನಂತರ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ."],
};

const $ = id => document.getElementById(id);
const form = $("report-form");
const actionForm = $("action-form");
const roleForm = $("role-form");
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
const referencePattern = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;
let language = "en";
let session;
let tickets = [];
let selected;
let submission;
let reviewDraft;
let dictated = false;
let linkedAsset;
let selectionRequest = 0;

const params = new URLSearchParams(location.search);
const requestedVillage = params.get("village");
const hasRequestedVillage = Object.hasOwn(villageDirectory, requestedVillage);
function currentDestination() {
  const url = new URL(location.href);
  if (url.hash === "#access") return "access";
  if (["#tracking", "#assisted-tracking"].includes(url.hash)
      || url.searchParams.get("view") === "track" || url.searchParams.has("ticket")) return "track";
  return "report";
}
let reportDestination = currentDestination();
let village = hasRequestedVillage ? requestedVillage : GramNavigation.remembered();
if (!village && reportDestination === "report") location.replace("/?choose=report");
if (params.get("from") === "ask" && hasRequestedVillage) {
  try {
    const draft = JSON.parse(sessionStorage.getItem("gramsakhi.askDraft"));
    if (draft?.village === village && typeof draft.description === "string") {
      form.elements.description.value = draft.description.slice(0, 2000);
      sessionStorage.removeItem("gramsakhi.askDraft");
    }
  } catch { /* The report can still be entered manually. */ }
}
let villageName = villageDirectory[village]?.name ?? "";
let returnAsset = params.get("returnAsset");
const returnQuery = returnAsset && /^[a-z]+\/[a-zA-Z0-9-]{1,100}$/.test(returnAsset)
  ? "?" + new URLSearchParams({ asset: returnAsset }) : "";
for (const link of document.querySelectorAll("[data-village-back]")) link.href = village ? "/" + returnQuery + "#" + village : "/?view=explore#villages";
$("reports-nav").href = "/reports.html?village=" + village;
$("report-back").dataset.extra = villageName;
$("report-page-title").dataset.extra = villageName;

const t = key => words[key]?.[language === "kn" ? 1 : 0] ?? "";
const snap=geoCapture(village || "sadahalli",t,id=>{
  village=id;villageName=villageDirectory[id].name;
  locationVillage.textContent = villageName;
  const url=new URL(location.href);url.searchParams.set("village",id);
  for(const key of ["ref","asset","category","ticket","returnAsset"])url.searchParams.delete(key);
  history.replaceState(null,"",url);
  for(const link of document.querySelectorAll("[data-village-back]"))link.href="/#"+id;
  $("reports-nav").href="/reports.html?village="+id;
  $("report-back").dataset.extra=villageName;$("report-page-title").dataset.extra=villageName;
  returnAsset=undefined;
  linkedAsset=undefined;linkAsset("linked-asset",null);
  selected=undefined;selectionRequest++;$("ticket-detail").hidden=true;tickets=[];
  setLanguage(language);reloadTickets();queuedUI(false);syncQueued();
});
const say = (id, key, extra = "") => {
  const element = $(id);
  element.dataset.text = key;
  element.dataset.extra = extra;
  element.textContent = [t(key), extra].filter(Boolean).join(" · ");
};
const date = value => new Intl.DateTimeFormat(language === "kn" ? "kn-IN" : "en-IN", {
  dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata",
}).format(new Date(value.replace(" ", "T") + "Z"));

async function api(path, body) {
  const response = await fetch(path, body === undefined ? {} : {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error);
  return data;
}

function renderList() {
  say("tracking-status", tickets.length ? "latest" : "empty");
  $("ticket-list").replaceChildren(...tickets.map(ticket => {
    const li = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    const name = document.createElement("strong");
    const status = document.createElement("span");
    name.textContent = ticket.landmark;
    status.textContent = t(ticket.status);
    status.className = "status-label";
    status.dataset.state = ticket.status;
    button.append(name, status);
    button.addEventListener("click", () => openTicket(ticket.id));
    li.append(button);
    return li;
  }));
}

function linkAsset(id, reference) {
  const container = $(id);
  container.hidden = !reference;
  if (!reference) return;
  const link = $(id + "-source");
  link.href = reference.startsWith("local/")?"/reports.html?village="+village+"&ticket="+reference.slice(6):"https://www.openstreetmap.org/" + reference;
  link.textContent = reference;
}

function renderTicket() {
  if (!selected) return;
  const { ticket, actions, events } = selected;
  $("ticket-heading").textContent = [villageDirectory[ticket.village]?.name ?? villageName, t(ticket.kind), t(ticket.category), ticket.landmark].join(" · ");
  $("ticket-reference").textContent = ticket.id;
  $("ticket-state").textContent = t(ticket.status);
  $("ticket-state").className = "status-label";
  $("ticket-state").dataset.state = ticket.status;
  linkAsset("ticket-asset", ticket.asset_ref);
  $("ticket-description").textContent = ticket.description;
  $("ticket-events").replaceChildren(...events.map(event => {
    const li = document.createElement("li");
    const time = document.createElement("time");
    time.dateTime = event.occurred_at.replace(" ", "T") + "Z";
    time.textContent = date(event.occurred_at);
    const state = document.createElement("strong");
    state.textContent = t(event.status);
    li.append(state, time);
    if (event.note) {
      const note = document.createElement("p");
      note.textContent = event.note;
      li.append(note);
    }
    return li;
  }));
  for(const f of selected.feedback??[]){
    const item=document.createElement("li");item.textContent=t("residentFeedback")+" · "+f.created_at+" UTC · "+f.note;$("ticket-events").append(item);
  }
  const approvals = selected.assetHistory ?? (selected.mapped ? [{
    reviewed_at: selected.mapped.created_at, review_note: selected.mapped.note,
  }] : []);
  for (const approval of approvals) {
    const item = document.createElement("li");
    item.textContent = [t("mapAsset"), approval.reviewed_at + " UTC", approval.review_note].join(" · ");
    $("ticket-events").append(item);
  }
  const previousAction = actionForm.elements.action.value;
  actionForm.elements.action.replaceChildren(...actions.map(action => new Option(t(action), action)));
  if (actions.includes(previousAction)) actionForm.elements.action.value = previousAction;
  actionForm.hidden = actions.length === 0;
  completionVisibility();renderEvidence();
  $("ticket-detail").hidden = false;
}

function completionVisibility(){
  const review = $("field-review");
  review.hidden = review.disabled = actionForm.elements.action.value !== "verify";
  if (!review.hidden) $("field-guidance").textContent = t("check_" + (selected.ticket.kind === "registration" ? "registration" : selected.ticket.category));
  $("completion-label").hidden=actionForm.elements.action.value!=="resolve";
}
actionForm.elements.action.onchange=completionVisibility;
function renderEvidence(){
  const host=$("ticket-photos");host.replaceChildren();const media=selected.evidence??[];
  host.hidden=!media.length;if(!media.length)return;
  const url=e=>"/api/tickets/"+selected.ticket.id+"/photos/"+e.revision;
  for(const e of media){
    const figure=document.createElement("figure"),image=document.createElement("img"),caption=document.createElement("figcaption");
    image.src=url(e);image.loading="lazy";image.alt=t(e.revision?"after":"before");
    const p=e.metadata.location;
    caption.textContent=[image.alt,t(e.source==="camera"?"captureLabel":"gallery"),e.metadata.exifTime||e.metadata.observed,e.created_at+" UTC",p?t(p.method)+" · "+p.lat.toFixed(5)+", "+p.lon.toFixed(5):t("noLocation"),t(selected.events.find(v=>v.revision===e.revision)?.status)].filter(Boolean).join(" · ");
    figure.append(image,caption);host.append(figure);
  }
  if(media[0].revision===0 && media.length>1){
    const box=document.createElement("div");box.className="photo-compare";
    for(const e of [media.at(-1),media[0]]){const img=document.createElement("img");img.src=url(e);img.alt=t(e.revision?"after":"before");box.append(img);}
    const label=document.createElement("label");label.textContent=t("comparePhotos");
    const range=document.createElement("input");range.type="range";range.value="50";range.oninput=()=>box.style.setProperty("--split",range.value+"%");
    label.append(range);host.prepend(box,label);
  }
}
async function openTicket(id) {
  const sequence = ++selectionRequest;
  try {
    const result = await api(`/api/tickets/${id}`);
    if (selectionRequest !== sequence) return;
    selected = result;
    actionForm.reset();
    say("action-status", "");
    say("tracking-status", "");
    renderTicket();
    $("ticket-detail").focus();
  } catch (error) {
    if (selectionRequest !== sequence) return;
    selected = undefined;
    $("ticket-detail").hidden = true;
    say("tracking-status", words[error.message] ? error.message : "unavailable");
  }
}

let nextPage = null;
let listRequest = 0;
$("older-tickets").addEventListener("click", () => reloadTickets(true));

async function reloadTickets(append = false) {
  if (append && !nextPage) return;
  const request = ++listRequest;
  const button = $("older-tickets");
  button.disabled = true;
  try {
    const filters = new URLSearchParams();
    if (village) filters.set("village", village);
    if (append) filters.set("before", nextPage);
    const page = await api("/api/tickets?" + filters);
    if (request !== listRequest) return;
    const seen = new Set(append ? tickets.map(ticket => ticket.id) : []);
    tickets = (append ? tickets : []).concat(page.tickets.filter(ticket => !seen.has(ticket.id)));
    nextPage = page.next;
    button.hidden = !nextPage;
    renderList();
  } catch {
    if (request === listRequest) say("tracking-status", "unavailable");
  } finally {
    if (request === listRequest) button.disabled = false;
  }
}

function setLanguage(next) {
  language = next;
  document.documentElement.lang = next;
  document.title = [villageName, t(reportDestination + "Destination"), "GramSakhi"].filter(Boolean).join(" · ");
  GramNavigation.render(reportDestination, village, language, linkedAsset?.ref ?? returnAsset);
  for (const element of document.querySelectorAll("[data-text]")) {
    element.textContent = [t(element.dataset.text), element.dataset.extra].filter(Boolean).join(" · ");
  }
  for (const button of document.querySelectorAll("[data-lang]")) {
    button.setAttribute("aria-pressed", String(button.dataset.lang === next));
  }
  renderWorkflowAccess();
  renderMemberships();
  snap.refresh();
  for(const b of document.querySelectorAll("[data-category-choice]")) b.textContent=t(b.dataset.categoryChoice);
  if (reviewDraft) renderReview();
  if (session) {
    const trackingMessage = $("tracking-status").dataset.text;
    renderList();
    say("tracking-status", trackingMessage || "");
    renderTicket();
  }
}

for (const button of document.querySelectorAll("[data-lang]")) {
  button.addEventListener("click", () => setLanguage(button.dataset.lang));
}

function bind(fn, target, status) {
  target.addEventListener("submit", async event => {
    event.preventDefault();
    const button = target.querySelector("[type=submit]");
    if (button.disabled) return;
    button.disabled = true;
    say(status, "");
    try {
      await fn(new FormData(target));
    } catch (error) {
      say(status, words[error.message] ? error.message : "unavailable");
    } finally {
      button.disabled = false;
    }
  });
}

const categoryChoices=document.createElement("div"); categoryChoices.className="geo-category-picks";
form.elements.category.closest("label").after(categoryChoices);
for(const option of form.elements.category.options) {
  if(!option.value)continue;
  const b=document.createElement("button"); b.type="button";b.dataset.categoryChoice=option.value;b.textContent=t(option.value);
  b.onclick=()=>{form.elements.category.value=option.value;form.elements.category.dispatchEvent(new Event("change"));};
  categoryChoices.append(b);
}
function categoryState(){for(const b of categoryChoices.children)b.setAttribute("aria-pressed",String(form.elements.category.value===b.dataset.categoryChoice));}
categoryState();
form.elements.category.addEventListener("change", () => {
  categoryState();
  const reference = linkedAsset?.category === form.elements.category.value ? linkedAsset.ref : null;
  linkAsset("linked-asset", reference);
});
form.elements.assisted.addEventListener("change", () => {
  const enabled = form.elements.assisted.checked;
  $("consent-row").hidden = !enabled;
  form.elements.consent.required = enabled;
  if (!enabled) form.elements.consent.checked = false;
});

function updatePrompt() {
  say("description-label", form.elements.kind.value === "correction" ? "correctionPrompt" : form.elements.kind.value==="registration" ? "registrationPrompt" : "issuePrompt");
}
for (const choice of form.querySelectorAll("[name=kind]")) choice.addEventListener("change", updatePrompt);

function renderReview() {
  $("review-village").textContent = villageName;
  $("review-kind").textContent = t(reviewDraft.kind);
  $("review-category").textContent = t(reviewDraft.category);
  $("review-landmark").textContent = reviewDraft.landmark;
  $("review-description").textContent = reviewDraft.description;
  const media=reviewDraft.evidence;
  $("review-evidence").textContent=media?[t(media.source==="camera"?"captureLabel":"gallery"),media.location?t(media.location.method)+" · "+media.location.lat.toFixed(6)+", "+media.location.lon.toFixed(6):t("noLocation")].join(" · "):t("noPhoto");
  $("review-photo").hidden=!media;
  if(media)$("review-photo").src="data:image/jpeg;base64,"+media.photo;
  else $("review-photo").removeAttribute("src");
}

const reportEditor = $("report-editor");
const landmark = form.elements.landmark;
const locationFields = document.createElement("div");
locationFields.className = "report-editor";
const locationVillage = document.createElement("h3");
locationVillage.className = "report-location-village";
const detailsFields = document.createElement("div");
detailsFields.className = "report-editor";
locationFields.append(locationVillage, landmark.closest("label"), $("linked-asset"), $("geosnap"));
detailsFields.append(...reportEditor.children);
reportEditor.append(locationFields, detailsFields);
let reportStep = 1;

function setReportStep(step) {
  reportStep = step;
  $("queue-controls").hidden = step !== 3;
  say("step-label", ["stepOne", "stepTwo", "stepThree"][step - 1]);
  $("step-label").tabIndex = -1;
  locationVillage.textContent = villageName;
  reportEditor.hidden = step === 3;
  locationFields.hidden = step !== 1;
  detailsFields.hidden = step !== 2;
  $("report-review").hidden = step !== 3;
  $("edit-report").hidden = step === 1;
  $("report-submit").formNoValidate = step !== 2;
  say("edit-report", step === 3 ? "edit" : "backStep");
  say("report-submit", ["continueReport", "review", "submit"][step - 1]);
  if (step !== 1 && $("geosnap").open) $("geosnap").open = false;
}

$("edit-report").addEventListener("click", () => {
  reviewDraft = undefined;
  setReportStep(reportStep - 1);
  say("report-status", "");
  $("step-label").focus();
});

function startAnother() {
  $("report-receipt").hidden = true;
  form.hidden = false;
  $("step-label").focus();
}
$("new-feedback").addEventListener("click", startAnother);
document.querySelector('a[href="#report-entry"]').addEventListener("click", () => {
  if (!$("report-receipt").hidden) startAnother();
});
$("track-receipt").addEventListener("click", () => {
  const id = $("receipt-reference").textContent;
  const url = new URL(location.href);
  url.searchParams.set("view", "track");
  url.searchParams.set("ticket", id);
  url.hash = "";
  history.pushState(null, "", url);
  renderDestination();
  $("lookup-form").elements.reference.value = id;
  $("lookup-form").elements.reference.focus();
  openTicket(id);
});

bind(async value => {
  if (reportStep === 1) {
    if (!landmark.reportValidity() || landmark.value.trim().length < 3) throw Error("invalidReport");
    // Validate pending uploads and the optional point before leaving the map.
    snap.read();
    setReportStep(2);
    $("step-label").focus();
    return;
  }
  if (reportStep === 2) {
    const evidence=snap.read();
    const payload = {
      ...(evidence ? {evidence} : {}),
      village,
      kind: value.get("kind"),
      category: value.get("category"),
      assetRef: value.get("kind")!=="registration" && linkedAsset?.category === value.get("category") ? linkedAsset.ref : null,
      landmark: value.get("landmark"),
      description: value.get("description"),
      channel: value.has("assisted") ? "assisted" : dictated ? "dictated" : "typed",
      consent: value.has("consent"),
      language,
    };
    if (payload.landmark.trim().length < 3 || payload.description.trim().length < 10) throw new Error("invalidReport");
    reviewDraft = payload;
    renderReview();
    setReportStep(3);
    $("review-title").focus();
    return;
  }
  const payload = reviewDraft;
  const key = JSON.stringify(payload);
  if (submission?.key !== key) {
    const trackingCode = payload.channel === "assisted"
      ? Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, "0")).join("")
      : undefined;
    submission = { key, id: crypto.randomUUID(), trackingCode };
  }
  const { trackingCode } = submission;
  const edit = $("edit-report");
  edit.disabled = true;
  let ticket;
  try {
    const body={ ...payload, id: submission.id,expectedReporter:session.id, trackingCode };
    try { ({ticket}=await api("/api/tickets",body)); }
    catch(error) {
      if((error instanceof TypeError || !navigator.onLine) && $("queue-consent").checked) {
        try{await queueEntry(queueKey(),"add",body);}catch(e){throw Error(e.name==="ConstraintError"?"queueFull":"queueFailed");}
        queuedUI(true);resetDraft();return;
      }
      throw error;
    }
  } finally {
    edit.disabled = false;
  }
  resetDraft();
  showReceipt(ticket, trackingCode);
  await reloadTickets();
}, form, "report-status");

function resetDraft(){
  submission = undefined;
  form.reset();snap.reset();categoryState();$("review-photo").removeAttribute("src");$("review-evidence").textContent="";
  linkedAsset = undefined;
  linkAsset("linked-asset", null);
  dictated = false;
  form.elements.assisted.dispatchEvent(new Event("change"));
  say("voice-status", "");
  reviewDraft = undefined;
  setReportStep(1);
  updatePrompt();
}
const privateReceipt = document.createElement("div");
const codeLabel = document.createElement("strong");
codeLabel.dataset.text = "privateCode";
const codeValue = document.createElement("code");
const codeHelp = document.createElement("p");
codeHelp.dataset.text = "privateCodeHelp";
const trackLink = document.createElement("a");
trackLink.href = "#assisted-tracking";
trackLink.dataset.text = "privateTrack";
privateReceipt.hidden = true;
privateReceipt.append(codeLabel, codeValue, codeHelp, trackLink);
$("receipt-reference").after(privateReceipt);
const assistedLink = trackLink.cloneNode();
$("lookup-form").after(assistedLink);
const trackingPanel = document.createElement("section");
trackingPanel.id = "assisted-tracking";
trackingPanel.setAttribute("aria-labelledby", "assisted-heading");
trackingPanel.hidden = true;
$("tracking").after(trackingPanel);
mountTracking(trackingPanel);
function renderDestination() {
  reportDestination = currentDestination();
  $("report-entry").hidden = !session || reportDestination !== "report";
  $("tracking").hidden = !session || reportDestination !== "track";
  $("access").hidden = !session || reportDestination !== "access";
  $("feedback-links").hidden = true;
  trackingPanel.hidden = reportDestination !== "track" || location.hash !== "#assisted-tracking";
  say("report-page-title", reportDestination + "Destination", villageName);
  const intro = document.querySelector(".feedback-heading > p");
  intro.dataset.text = reportDestination === "track" ? "trackIntro" : "reportIntro";
  intro.hidden = reportDestination === "access";
  setLanguage(language);
}

function openAssistedTracking(event) {
  event.preventDefault();
  const url = new URL(location.href);
  url.searchParams.set("view", "track");
  url.searchParams.delete("ticket");
  url.hash = "assisted-tracking";
  history.pushState(null, "", url);
  renderDestination();
  $("assisted-heading").focus();
}
trackLink.addEventListener("click", openAssistedTracking);
assistedLink.addEventListener("click", openAssistedTracking);
window.addEventListener("popstate", renderDestination);
window.addEventListener("hashchange", renderDestination);

function showReceipt(ticket, trackingCode){
  privateReceipt.hidden = !trackingCode;
  codeValue.textContent = trackingCode ?? "";
  $("receipt-reference").textContent = ticket.id;
  form.hidden = true;
  $("report-receipt").hidden = false;
  $("receipt-title").focus();
}
const queueKey=()=>session.id+"|"+village;
function queuedUI(queued){$("queue-discard").hidden=!queued;say("queue-message",queued?"queued":"");}
let syncing=false;
async function syncQueued(){
  if(!session||syncing)return;
  syncing=true;
  try{
    const key=queueKey();
    const body=await queueEntry(key,"get");
    if(!body)return;
    queuedUI(true);
    if(!navigator.onLine)return;
    $("queue-discard").disabled=true;
    const {ticket}=await api("/api/tickets",body);
    await queueEntry(key,"delete");if(key!==queueKey())return;queuedUI(false);
    say("queue-message","saved",ticket.id);
    if (body.trackingCode) {
      // Display the code without taking over an in-progress draft.
      say("queue-message", "saved", ticket.id + " · " + body.trackingCode);
    }
    await reloadTickets();
  }catch(e){if(!$("queue-discard").hidden)say("queue-message",words[e.message]?e.message:"queued");}
  finally{syncing=false;$("queue-discard").disabled=false;}
}
$("queue-discard").onclick=async()=>{try{await queueEntry(queueKey(),"delete");queuedUI(false);}catch{say("queue-message","queueFailed");}};
window.addEventListener("online",syncQueued);

bind(async value => {
  const id = value.get("reference").trim().toLowerCase();
  if (!referencePattern.test(id)) {
    selected = undefined;
    $("ticket-detail").hidden = true;
    throw new Error("missing");
  }
  await openTicket(id);
}, $("lookup-form"), "tracking-status");

bind(async value => {
  const { id, revision } = selected.ticket;
  const proof=value.get("action")==="resolve" && $("completion-file").files[0] ? await galleryPhoto($("completion-file").files[0]) : null;
  const updated = await api(`/api/tickets/${id}/actions`, {
    ...(value.get("action") === "verify" ? {inspection: {at: new Date(value.get("checkedAt")).toISOString(), result: value.get("fieldResult")}} : {}),
    ...(proof ? {evidence:proof} : {}),action: value.get("action"), note: value.get("note"), revision,
  });
  await reloadTickets();
  if (selected?.ticket.id === id && selected.ticket.revision <= revision) {
    selected = updated;
    actionForm.reset();
    renderTicket();
    say("tracking-status", "updated");
    $("ticket-detail").focus();
  }
}, actionForm, "action-status");

// A browser can hold the previous HTML across a rolling deployment.
if (!$("membership-list")) {
  const label = document.createElement("label");
  const title = document.createElement("span");
  title.dataset.text = "existingMembership";
  const select = document.createElement("select");
  select.id = "membership-list";
  label.append(title, select);
  roleForm.prepend(label);

  const fieldset = document.createElement("fieldset");
  fieldset.id = "village-scope";
  const legend = document.createElement("legend");
  legend.dataset.text = "scopeLabel";
  const options = document.createElement("div");
  options.id = "scope-options";
  fieldset.append(legend, options);
  roleForm.querySelector('[type="submit"]').before(fieldset);
}
const membershipList = $("membership-list");
let memberships = [];
const scopeChecks = [];
for (const [id, entry] of Object.entries(villageDirectory)) {
  const label = document.createElement("label");
  label.className = "report-check";
  const input = document.createElement("input");
  input.type = "checkbox";
  input.name = "scope";
  input.value = id;
  label.append(input, entry.name);
  $("scope-options").append(label);
  scopeChecks.push(input);
}
function syncRoleForm() {
  const reporter = roleForm.elements.role.value === "reporter";
  $("village-scope").hidden = reporter;
  $("village-scope").disabled = reporter;
}
roleForm.elements.role.addEventListener("change", syncRoleForm);
function renderMemberships() {
  const current = membershipList.value;
  membershipList.replaceChildren(new Option(t("newMembership"), ""), ...memberships.map(member =>
    new Option(member.id + " · " + t(member.role), member.id)));
  membershipList.value = memberships.some(member => member.id === current) ? current : "";
}
async function loadMemberships() {
  try {
    ({ memberships } = await api("/api/roles"));
    renderMemberships();
  } catch {
    say("role-status", "unavailable");
  }
}
membershipList.onchange = () => {
  const member = memberships.find(entry => entry.id === membershipList.value);
  roleForm.elements.userId.value = member?.id ?? "";
  roleForm.elements.role.value = member?.role ?? "reporter";
  for (const checkbox of scopeChecks) checkbox.checked = member?.villages.includes(checkbox.value) ?? false;
  syncRoleForm();
};
function renderWorkflowAccess() {
  if (!session) return;
  const names = (session.villages ?? []).map(id => villageDirectory[id].name);
  const extra = ["assistant", "handler", "verifier"].includes(session.role) ? names.join(", ") || t("scopeUnassigned") : "";
  say("role-label", session.role, extra);
  const canAssist = session.role === "assistant" && session.villages?.includes(village);
  $("assistance").hidden = !canAssist;
  if (!canAssist && form.elements.assisted.checked) {
    form.elements.assisted.checked = false;
    form.elements.assisted.dispatchEvent(new Event("change"));
  }
}
bind(async value => {
  const role = value.get("role");
  const villages = value.getAll("scope");
  if (role !== "reporter" && !villages.length) throw Error("scopeMissing");
  await api("/api/roles", { userId: value.get("userId").trim(), role, villages });
  roleForm.reset();
  syncRoleForm();
  say("role-status", "roleSaved");
  await loadMemberships();
}, roleForm, "role-status");


if (SpeechRecognition) {
  $("voice-controls").hidden = false;
  $("dictate").addEventListener("click", () => {
    const recognition = new SpeechRecognition();
    recognition.lang = language === "kn" ? "kn-IN" : "en-IN";
    recognition.interimResults = false;
    const button = $("dictate");
    button.disabled = true;
    $("report-submit").disabled = true;
    recognition.onresult = event => {
      const field = form.elements.description;
      const transcript = Array.from(event.results, result => result[0].transcript).join(" ");
      field.value = [field.value.trim(), transcript].filter(Boolean).join(" ").slice(0, 2000);
      dictated = true;
      say("voice-status", "voiceAdded");
    };
    recognition.onerror = () => say("voice-status", "voiceUnavailable");
    recognition.onend = () => {
      button.disabled = false;
      $("report-submit").disabled = false;
      if ($("voice-status").dataset.text === "listening") say("voice-status", "voiceUnavailable");
    };
    try {
      recognition.start();
      say("voice-status", "listening");
    } catch {
      button.disabled = false;
      $("report-submit").disabled = false;
      say("voice-status", "voiceUnavailable");
    }
  });
} else {
  say("voice-status", "voiceUnavailable");
}

async function init() {
  try {
    session = await api("/api/session");
    setReportStep(1);
    say("session-status", "");
    renderWorkflowAccess();
    $("workflow-id").textContent = session.id;

    roleForm.hidden = session.role !== "admin";
    if (session.role === "admin") { syncRoleForm(); loadMemberships(); }
    renderDestination();
    if (reportDestination === "report" && village) syncQueued();
    if(reportDestination==="report" && params.get("mode")==="geosnap"){$("geosnap").open=true;$("geosnap").scrollIntoView({block:"start"});}
    const category = params.get("category");
    if (["road", "water", "school", "health", "transport"].includes(category)) {
      form.elements.category.value = category;categoryState();
      form.elements.landmark.value = (params.get("asset") ?? "").slice(0, 180);
      const ref = params.get("ref");
      if (/^(node|way)\/\d{1,15}$/.test(ref) || (ref?.startsWith("local/") && referencePattern.test(ref.slice(6)))) {
        linkedAsset = { category, ref };
        linkAsset("linked-asset", ref);
      }
    }
    await reloadTickets();
    if(reportDestination==="track" && referencePattern.test(params.get("ticket")??""))await openTicket(params.get("ticket"));
  } catch (error) {
    if (error.message === "signIn") {
      const link = $("feedback-sign-in");
      link.href = "/signin-with-chatgpt?return_to=" + encodeURIComponent(location.pathname + location.search + location.hash);
      link.hidden = false;
    }
    say("session-status", words[error.message] ? error.message : "unavailable");
  }
}
renderDestination();
init();
