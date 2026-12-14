import React, { useState } from 'react';
import {
  Check,
  ChevronDown,
  ExternalLink,
  Eye,
  Globe,
  Monitor,
  MoreVertical,
  PlayCircle,
  Smartphone,
} from 'lucide-react';
import type { DriveGuideDevice, PhoneWalkthroughPlatform } from '../../utils/newGalleryHelpers';

export const GOOGLE_DRIVE_MY_DRIVE_URL = 'https://drive.google.com/drive/my-drive';

const WALKTHROUGH_VIDEOS = {
  computer: {
    label: 'Computer walkthrough',
    src: '/assets/aistudio/Piclaya-Computer_f0f6d909.mp4',
    poster: '/assets/aistudio/Piclaya-Computer_c617ea35.jpg',
  },
  iphone: {
    label: 'iPhone walkthrough',
    src: '/assets/aistudio/Piclaya-iPhone_7ccfcb3b.mp4',
    poster: '/assets/aistudio/Piclaya-iPhone_53da2314.jpg',
  },
  android: {
    label: 'Android walkthrough',
    src: '/assets/aistudio/Piclaya-Android_bae81cf8.mp4',
    poster: '/assets/aistudio/Piclaya-Android_8ecfa251.jpg',
  },
} as const;

interface DriveConnectionGuideProps {
  device: DriveGuideDevice;
  onDeviceChange: (device: DriveGuideDevice) => void;
  highlightStep2: boolean;
  step2Ref?: React.RefObject<HTMLLIElement | null>;
  initialPhonePlatform?: PhoneWalkthroughPlatform;
  reducedMotion?: boolean;
}

function DriveSettingsExample() {
  return (
    <div
      aria-label="Example of the Google Drive sharing settings to choose: Anyone with the link and Viewer"
      className="mt-4 rounded-[14px] bg-[#F4EFFF] dark:bg-[#221A3B] border border-[#DDD0FE] dark:border-[#43307A] p-4 sm:p-5 space-y-3 select-none"
    >
      <p className="text-[13px] font-semibold text-[#5814D4] dark:text-[#D8C4FF]">
        Example — choose these settings in Google Drive
      </p>

      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-3 rounded-[10px] bg-white dark:bg-[#17181E] border border-[#E5DEFF] dark:border-[#392B63] px-3.5 py-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-9 h-9 rounded-full bg-[#F4EFFF] dark:bg-[#2C1F52] text-[#7020F8] dark:text-[#C4B5FD] flex items-center justify-center shrink-0">
              <Globe className="w-5 h-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <span className="block text-[12.5px] text-[#60606F] dark:text-[#A1A1B2] leading-tight">
                General access
              </span>
              <span className="block text-[16px] font-bold text-[#111114] dark:text-[#F4F4F8] leading-snug">
                Anyone with the link
              </span>
            </div>
          </div>
          <span
            aria-hidden="true"
            className="w-7 h-7 rounded-full bg-[#DCFCE7] dark:bg-[#0F2E22] text-[#16A34A] dark:text-[#4ADE80] flex items-center justify-center shrink-0"
          >
            <Check className="w-4 h-4" strokeWidth={2.5} />
          </span>
        </div>

        <div className="flex items-center justify-between gap-3 rounded-[10px] bg-white dark:bg-[#17181E] border border-[#E5DEFF] dark:border-[#392B63] px-3.5 py-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-9 h-9 rounded-full bg-[#F4EFFF] dark:bg-[#2C1F52] text-[#7020F8] dark:text-[#C4B5FD] flex items-center justify-center shrink-0">
              <Eye className="w-5 h-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <span className="block text-[12.5px] text-[#60606F] dark:text-[#A1A1B2] leading-tight">
                Role
              </span>
              <span className="block text-[16px] font-bold text-[#111114] dark:text-[#F4F4F8] leading-snug">
                Viewer
              </span>
            </div>
          </div>
          <span
            aria-hidden="true"
            className="w-7 h-7 rounded-full bg-[#DCFCE7] dark:bg-[#0F2E22] text-[#16A34A] dark:text-[#4ADE80] flex items-center justify-center shrink-0"
          >
            <Check className="w-4 h-4" strokeWidth={2.5} />
          </span>
        </div>
      </div>

      <div className="pt-1 space-y-1.5 text-[14.5px] leading-[1.55] text-[#4A4A5A] dark:text-[#CFCFE0]">
        <p>
          <strong className="font-semibold text-[#111114] dark:text-[#F4F4F8]">Viewer</strong> means
          people with the link can see your photos without being able to edit them through that
          link.
        </p>
        <p className="text-[14px] text-[#60606F] dark:text-[#A1A1B2]">
          Anyone with your Google Drive link can view these photos. Only include photos you&apos;re
          comfortable sharing.
        </p>
      </div>
    </div>
  );
}

export function DriveConnectionGuide({
  device,
  onDeviceChange,
  highlightStep2,
  step2Ref,
  initialPhonePlatform = 'iphone',
  reducedMotion = false,
}: DriveConnectionGuideProps) {
  const [videoOpen, setVideoOpen] = useState(false);
  const [phonePlatform, setPhonePlatform] = useState<PhoneWalkthroughPlatform>(initialPhonePlatform);

  const activeVideo =
    device === 'computer'
      ? WALKTHROUGH_VIDEOS.computer
      : phonePlatform === 'android'
        ? WALKTHROUGH_VIDEOS.android
        : WALKTHROUGH_VIDEOS.iphone;

  return (
    <div
      data-testid="drive-connection-guide"
      className="space-y-6"
    >
      {/* Top Action Strip: Phone / Computer Segmented Switch + Open Google Drive Button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
        <div
          role="tablist"
          aria-label="Choose your device for instructions"
          className="inline-flex items-center p-1 rounded-[12px] bg-[#F3F2F8] dark:bg-[#1E1F27] border border-[#E5E5EC] dark:border-[#2A2B35] self-start"
        >
          <button
            type="button"
            role="tab"
            id="guide-tab-phone"
            aria-selected={device === 'phone'}
            aria-controls="guide-steps-panel"
            onClick={() => onDeviceChange('phone')}
            className={`min-h-[44px] px-4 sm:px-5 rounded-[9px] text-[15px] font-semibold inline-flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap shrink-0 ${
              device === 'phone'
                ? 'bg-white dark:bg-[#14151A] text-[#111114] dark:text-[#F4F4F8] shadow-[0_1px_3px_rgba(17,17,20,0.08)]'
                : 'text-[#60606F] dark:text-[#A1A1B2] hover:text-[#111114] dark:hover:text-white'
            }`}
          >
            <Smartphone
              className={`w-[18px] h-[18px] ${
                device === 'phone' ? 'text-[#7020F8] dark:text-[#A78BFA]' : ''
              }`}
              aria-hidden="true"
            />
            <span>Phone</span>
          </button>

          <button
            type="button"
            role="tab"
            id="guide-tab-computer"
            aria-selected={device === 'computer'}
            aria-controls="guide-steps-panel"
            onClick={() => onDeviceChange('computer')}
            className={`min-h-[44px] px-4 sm:px-5 rounded-[9px] text-[15px] font-semibold inline-flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap shrink-0 ${
              device === 'computer'
                ? 'bg-white dark:bg-[#14151A] text-[#111114] dark:text-[#F4F4F8] shadow-[0_1px_3px_rgba(17,17,20,0.08)]'
                : 'text-[#60606F] dark:text-[#A1A1B2] hover:text-[#111114] dark:hover:text-white'
            }`}
          >
            <Monitor
              className={`w-[18px] h-[18px] ${
                device === 'computer' ? 'text-[#7020F8] dark:text-[#A78BFA]' : ''
              }`}
              aria-hidden="true"
            />
            <span>Computer</span>
          </button>
        </div>

        <a
          href={GOOGLE_DRIVE_MY_DRIVE_URL}
          target="_blank"
          rel="noopener noreferrer"
          data-testid="open-google-drive-btn"
          className="min-h-[48px] px-5 rounded-[10px] border border-[#D9D9E4] dark:border-[#343544] bg-white dark:bg-[#17181E] hover:border-[#7020F8] hover:bg-[#FAFAFC] dark:hover:bg-[#1F2029] text-[15px] font-semibold text-[#111114] dark:text-[#F4F4F8] inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <span>Open Google Drive</span>
          <ExternalLink className="w-4 h-4 text-[#60606F] dark:text-[#A1A1B2]" aria-hidden="true" />
        </a>
      </div>

      {/* Three Numbered Steps */}
      <div
        id="guide-steps-panel"
        role="tabpanel"
        aria-labelledby={device === 'phone' ? 'guide-tab-phone' : 'guide-tab-computer'}
        className="rounded-[16px] border border-[#E5E5EC] dark:border-[#2A2B35] bg-white dark:bg-[#17181E] p-5 sm:p-7"
      >
        <ol className="space-y-7">
          {/* STEP 1 */}
          <li className="flex items-start gap-4 sm:gap-5">
            <span
              aria-hidden="true"
              className="w-11 h-11 rounded-full bg-[#F4EFFF] dark:bg-[#2C1F52] text-[#7020F8] dark:text-[#C4B5FD] text-[18px] font-bold flex items-center justify-center shrink-0 mt-0.5 tabular-nums"
            >
              1
            </span>
            <div className="min-w-0 flex-1 space-y-1.5">
              <h3 className="text-[20px] sm:text-[22px] font-semibold tracking-[-0.02em] text-[#111114] dark:text-[#F4F4F8] leading-snug">
                Find your folder
              </h3>
              {device === 'phone' ? (
                <p className="text-[16px] sm:text-[17px] leading-[1.6] text-[#4A4A5A] dark:text-[#D4D4E0]">
                  Open the Google Drive app. Tap the three dots{' '}
                  <span
                    aria-hidden="true"
                    className="inline-flex items-center justify-center align-middle w-7 h-7 mx-0.5 rounded-[7px] bg-[#F4F4F9] dark:bg-[#23242F] border border-[#E5E5EC] dark:border-[#343544] text-[#111114] dark:text-[#F4F4F8]"
                  >
                    <MoreVertical className="w-4 h-4" />
                  </span>{' '}
                  beside your photo folder, then tap{' '}
                  <strong className="font-semibold text-[#111114] dark:text-white">
                    Manage access
                  </strong>
                  .
                </p>
              ) : (
                <p className="text-[16px] sm:text-[17px] leading-[1.6] text-[#4A4A5A] dark:text-[#D4D4E0]">
                  Open Google Drive. Right-click your photo folder and select{' '}
                  <strong className="font-semibold text-[#111114] dark:text-white">Share</strong>.
                </p>
              )}
            </div>
          </li>

          {/* STEP 2 */}
          <li
            ref={step2Ref}
            data-testid="drive-guide-step-2"
            data-highlighted={highlightStep2 ? 'true' : 'false'}
            className={`flex items-start gap-4 sm:gap-5 transition-colors ${
              reducedMotion ? '' : 'duration-200'
            } ${
              highlightStep2
                ? 'rounded-[14px] p-4 -mx-4 bg-[#FAF7FF] dark:bg-[#1E1734] ring-2 ring-[#7020F8] dark:ring-[#A78BFA]'
                : ''
            }`}
          >
            <span
              aria-hidden="true"
              className={`w-11 h-11 rounded-full text-[18px] font-bold flex items-center justify-center shrink-0 mt-0.5 tabular-nums ${
                highlightStep2
                  ? 'bg-[#7020F8] text-white'
                  : 'bg-[#F4EFFF] dark:bg-[#2C1F52] text-[#7020F8] dark:text-[#C4B5FD]'
              }`}
            >
              2
            </span>
            <div className="min-w-0 flex-1 space-y-1.5">
              {highlightStep2 && (
                <p className="text-[13.5px] font-semibold text-[#7020F8] dark:text-[#C4B5FD]">
                  Check this setting in Google Drive
                </p>
              )}
              <h3 className="text-[20px] sm:text-[22px] font-semibold tracking-[-0.02em] text-[#111114] dark:text-[#F4F4F8] leading-snug">
                {device === 'phone' ? 'Choose who can view' : 'Change your sharing settings'}
              </h3>
              {device === 'phone' ? (
                <p className="text-[16px] sm:text-[17px] leading-[1.6] text-[#4A4A5A] dark:text-[#D4D4E0]">
                  Under{' '}
                  <strong className="font-semibold text-[#111114] dark:text-white">
                    General access
                  </strong>
                  , tap the current setting or{' '}
                  <strong className="font-semibold text-[#111114] dark:text-white">Change</strong>,
                  then select:
                </p>
              ) : (
                <p className="text-[16px] sm:text-[17px] leading-[1.6] text-[#4A4A5A] dark:text-[#D4D4E0]">
                  Under{' '}
                  <strong className="font-semibold text-[#111114] dark:text-white">
                    General access
                  </strong>
                  , change{' '}
                  <strong className="font-semibold text-[#111114] dark:text-white">
                    Restricted
                  </strong>{' '}
                  to{' '}
                  <strong className="font-semibold text-[#111114] dark:text-white">
                    Anyone with the link
                  </strong>
                  . Make sure{' '}
                  <strong className="font-semibold text-[#111114] dark:text-white">Viewer</strong>{' '}
                  is selected.
                </p>
              )}

              <DriveSettingsExample />
            </div>
          </li>

          {/* STEP 3 */}
          <li className="flex items-start gap-4 sm:gap-5">
            <span
              aria-hidden="true"
              className="w-11 h-11 rounded-full bg-[#F4EFFF] dark:bg-[#2C1F52] text-[#7020F8] dark:text-[#C4B5FD] text-[18px] font-bold flex items-center justify-center shrink-0 mt-0.5 tabular-nums"
            >
              3
            </span>
            <div className="min-w-0 flex-1 space-y-1.5">
              <h3 className="text-[20px] sm:text-[22px] font-semibold tracking-[-0.02em] text-[#111114] dark:text-[#F4F4F8] leading-snug">
                Copy and paste the link
              </h3>
              {device === 'phone' ? (
                <p className="text-[16px] sm:text-[17px] leading-[1.6] text-[#4A4A5A] dark:text-[#D4D4E0]">
                  Save your changes if prompted. Tap{' '}
                  <strong className="font-semibold text-[#111114] dark:text-white">Copy link</strong>{' '}
                  in Google Drive, then return here and paste it below.
                </p>
              ) : (
                <p className="text-[16px] sm:text-[17px] leading-[1.6] text-[#4A4A5A] dark:text-[#D4D4E0]">
                  Click{' '}
                  <strong className="font-semibold text-[#111114] dark:text-white">Copy link</strong>
                  , then click{' '}
                  <strong className="font-semibold text-[#111114] dark:text-white">Done</strong>.
                  Return to Piclaya and paste your folder link below.
                </p>
              )}
            </div>
          </li>
        </ol>

        {/* Optional Visual Video Walkthrough */}
        <div className="mt-7 pt-5 border-t border-[#EFEFF5] dark:border-[#262730]">
          <button
            type="button"
            aria-expanded={videoOpen}
            onClick={() => setVideoOpen((v) => !v)}
            className="min-h-[44px] inline-flex items-center gap-2 text-[15px] font-semibold text-[#7020F8] dark:text-[#C4B5FD] hover:underline cursor-pointer"
          >
            <PlayCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span>
              {videoOpen ? 'Hide visual walkthrough' : 'Watch quick visual walkthrough (15s)'}
            </span>
            <ChevronDown
              className={`w-4 h-4 transition-transform ${
                reducedMotion ? 'duration-0' : 'duration-200'
              } ${videoOpen ? 'rotate-180' : ''}`}
              aria-hidden="true"
            />
          </button>

          {videoOpen && (
            <div className="mt-4 space-y-3 pc-panel-enter">
              {device === 'phone' && (
                <div className="flex items-center gap-2">
                  <span className="text-[14px] text-[#60606F] dark:text-[#A1A1B2]">Phone type:</span>
                  <div className="inline-flex items-center p-0.5 rounded-[9px] bg-[#F3F2F8] dark:bg-[#1E1F27] border border-[#E5E5EC] dark:border-[#2A2B35]">
                    <button
                      type="button"
                      onClick={() => setPhonePlatform('iphone')}
                      className={`min-h-[36px] px-3 rounded-[7px] text-[13.5px] font-semibold transition-colors cursor-pointer ${
                        phonePlatform === 'iphone'
                          ? 'bg-white dark:bg-[#14151A] text-[#111114] dark:text-white shadow-xs'
                          : 'text-[#60606F] dark:text-[#A1A1B2]'
                      }`}
                    >
                      iPhone
                    </button>
                    <button
                      type="button"
                      onClick={() => setPhonePlatform('android')}
                      className={`min-h-[36px] px-3 rounded-[7px] text-[13.5px] font-semibold transition-colors cursor-pointer ${
                        phonePlatform === 'android'
                          ? 'bg-white dark:bg-[#14151A] text-[#111114] dark:text-white shadow-xs'
                          : 'text-[#60606F] dark:text-[#A1A1B2]'
                      }`}
                    >
                      Android
                    </button>
                  </div>
                </div>
              )}

              <div className="rounded-[12px] overflow-hidden border border-[#E5E5EC] dark:border-[#2A2B35] bg-[#111114]">
                <video
                  key={activeVideo.src}
                  src={activeVideo.src}
                  poster={activeVideo.poster}
                  controls
                  playsInline
                  preload="metadata"
                  aria-label={activeVideo.label}
                  className="w-full h-auto max-h-[420px] block"
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
