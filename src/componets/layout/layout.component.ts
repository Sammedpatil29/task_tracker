import { Component, OnInit, OnDestroy, NgZone } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { Capacitor } from '@capacitor/core';
import { IonIcon } from '@ionic/angular';
import { TaskTrackerService } from '../../services/task-tracker.service';
import { ModalService } from '../../services/modal.service';
import { ModalComponent } from '../modal/modal.component';
import { HydrationService } from '../../services/hydration.service';
import { ThemeService } from '../../services/theme.service';
import { PremiumService } from '../../services/premium.service';
import { AdmobService } from '../../services/admob.service';
import { PremiumModalComponent } from '../premium-modal/premium-modal.component';

export interface TrackOption {
  id: string;
  title: string;
  badge?: string;
  icon: string;
  color: string;
  path: string;
}

@Component({
  selector: 'app-layout',
  imports: [CommonModule, RouterModule, IonIcon, ModalComponent, PremiumModalComponent],
  templateUrl: './layout.component.html',
  styleUrl: './layout.component.css'
})
export class LayoutComponent implements OnInit, OnDestroy {
  userName: string = 'User';
  userEmoji: string = '🌱';
  year: number = new Date().getFullYear();

  // Platform detection (Play Store download button shown only on web, never on native mobile)
  isNativeApp: boolean = Capacitor.isNativePlatform();
  playStoreUrl: string = 'https://play.google.com/store/apps/details?id=com.discipline.tasktracker';

  // Desktop/Web collapsible sidebar state
  isSidebarCollapsed: boolean = false;

  // 3-Method Tracking Prompt Popup
  showTrackPrompt: boolean = false;
  private lastActiveUpdate: number = 0;

  // Active Premium Time Popup
  showPremiumStatusModal: boolean = false;
  isSupportAdLoading: boolean = false;
  supportAdFeedback: string = '';
  supportAdFeedbackType: 'success' | 'info' | null = null;

  trackOptions: TrackOption[] = [
    {
      id: 'discipline',
      title: 'Habits',
      badge: 'Streaks',
      icon: 'trending-up-outline',
      color: '#10b981',
      path: '/home'
    },
    {
      id: 'productivity',
      title: 'Productivity',
      badge: 'Time',
      icon: 'timer-outline',
      color: '#3b82f6',
      path: '/productivity'
    },
    {
      id: 'diet',
      title: 'Meals',
      badge: 'Diet',
      icon: 'nutrition-outline',
      color: '#f59e0b',
      path: '/diet'
    },
    {
      id: 'analytics',
      title: 'Analytics',
      badge: 'Insights',
      icon: 'analytics-outline',
      color: '#8b5cf6',
      path: '/analytics'
    }
  ];

  navItems = [
    { label: 'Analytics & Insights', shortLabel: 'Analytics', path: '/analytics', icon: 'analytics-outline' },
    { label: 'Discipline Tracker', shortLabel: 'Habits', path: '/home', icon: 'trending-up-outline' },
    { label: 'Diet Tracker', shortLabel: 'Diet', path: '/diet', icon: 'nutrition-outline' },
    { label: 'Productivity Tracker', shortLabel: 'Time', path: '/productivity', icon: 'timer-outline' },
    { label: 'Settings & Profile', shortLabel: 'Settings', path: '/settings', icon: 'settings-outline' }
  ];

  constructor(
    private router: Router,
    public tracker: TaskTrackerService,
    private modalService: ModalService,
    public hydrationService: HydrationService,
    public themeService: ThemeService,
    public premiumService: PremiumService,
    public admobService: AdmobService,
    private ngZone: NgZone
  ) {}

  toggleTheme() {
    this.themeService.toggleTheme();
  }

  toggleSidebar() {
    this.isSidebarCollapsed = !this.isSidebarCollapsed;
    try {
      localStorage.setItem('discipline_sidebar_collapsed', String(this.isSidebarCollapsed));
    } catch {}
  }

  get premiumExpiryFormatted(): string {
    const expiry = this.premiumService.premiumUntil$.value;
    if (!expiry) return '';
    const d = new Date(expiry);
    const timeStr = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const dateStr = d.toLocaleDateString([], { month: 'short', day: 'numeric' });
    return `Active until ${dateStr} at ${timeStr}.`;
  }

  onPremiumBadgeClick() {
    this.premiumService.evaluateStatus();

    if (this.premiumService.isPremium$.value) {
      this.supportAdFeedback = '';
      this.supportAdFeedbackType = null;
      this.showPremiumStatusModal = true;
    } else {
      this.premiumService.openAdModal();
    }
  }

  closePremiumStatusModal() {
    if (this.isSupportAdLoading) return;
    this.showPremiumStatusModal = false;
    this.supportAdFeedback = '';
    this.supportAdFeedbackType = null;
  }

  async onWatchSupportAd() {
    if (!this.isNativeApp || !this.premiumService.isPremium$.value || this.isSupportAdLoading) {
      return;
    }

    this.isSupportAdLoading = true;
    this.supportAdFeedback = '';
    this.supportAdFeedbackType = null;

    try {
      const result = await this.premiumService.watchSupportAd();
      this.ngZone.run(() => {
        this.supportAdFeedback = result.message;
        this.supportAdFeedbackType = result.completed ? 'success' : 'info';
      });
    } catch {
      this.ngZone.run(() => {
        this.supportAdFeedback = 'Reward ad is unavailable right now. Please try again shortly.';
        this.supportAdFeedbackType = 'info';
      });
    } finally {
      this.ngZone.run(() => {
        this.isSupportAdLoading = false;
      });
    }
  }

  ngOnInit() {
    try {
      this.isSidebarCollapsed = localStorage.getItem('discipline_sidebar_collapsed') === 'true';
    } catch {}

    const token = this.tracker.getToken();
    if (!token) {
      this.router.navigate(['/login']);
      return;
    }

    this.loadUserData();
    this.tracker.loadTodayWater();

    // Enforce 1-Ad-Per-Day Premium Access Check on App Start
    this.premiumService.enforceAccessCheck().then(() => {
      if (this.premiumService.isPremium$.value) {
        this.checkPromptTrigger();
      }
    });

    // Attach listeners for tab reactivation after 1hr or away time
    if (typeof window !== 'undefined') {
      document.addEventListener('visibilitychange', this.onVisibilityChange);
      window.addEventListener('focus', this.onWindowFocus);
      window.addEventListener('click', this.onUserActivity, { passive: true });
      window.addEventListener('keydown', this.onKeydown);
    }
  }

  ngOnDestroy() {
    if (typeof window !== 'undefined') {
      document.removeEventListener('visibilitychange', this.onVisibilityChange);
      window.removeEventListener('focus', this.onWindowFocus);
      window.removeEventListener('click', this.onUserActivity);
      window.removeEventListener('keydown', this.onKeydown);
    }
  }

  checkPromptTrigger() {
    if (!this.premiumService.isPremium$.value) {
      return;
    }
    const justLoggedIn = sessionStorage.getItem('justLoggedIn') === 'true';
    const sessionPromptShown = sessionStorage.getItem('sessionTrackPromptShown') === 'true';
    const lastPromptTime = Number(localStorage.getItem('lastTrackPromptTime') || '0');
    const now = Date.now();
    const oneHour = 60 * 60 * 1000;

    // Trigger if just logged in, or fresh session, or > 1 hour since last prompt
    if (justLoggedIn || !sessionPromptShown || (now - lastPromptTime >= oneHour)) {
      sessionStorage.removeItem('justLoggedIn');
      sessionStorage.setItem('sessionTrackPromptShown', 'true');
      this.openTrackPrompt();
    }
  }

  openTrackPrompt() {
    const now = Date.now();
    localStorage.setItem('lastTrackPromptTime', now.toString());
    localStorage.setItem('lastUserActiveTime', now.toString());
    this.showTrackPrompt = true;
  }

  closeTrackPrompt() {
    this.showTrackPrompt = false;
    const now = Date.now();
    localStorage.setItem('lastTrackPromptTime', now.toString());
    localStorage.setItem('lastUserActiveTime', now.toString());
  }

  get waterPct(): number {
    const current = this.tracker.todayWater$.value || 0;
    const target = this.tracker.waterGoal$.value || 2500;
    return Math.min(100, Math.round((current / (target || 1)) * 100));
  }

  addPromptWater(delta: number, event?: MouseEvent) {
    if (event) {
      event.stopPropagation();
    }
    this.tracker.quickAddTodayWater(delta);
  }

  selectTrackOption(path: string) {
    this.closeTrackPrompt();
    this.router.navigate([path]);
  }

  private onVisibilityChange = () => {
    if (document.visibilityState === 'visible') {
      this.premiumService.enforceAccessCheck();
      const lastActive = Number(localStorage.getItem('lastUserActiveTime') || '0');
      const lastPrompt = Number(localStorage.getItem('lastTrackPromptTime') || '0');
      const now = Date.now();
      const oneHour = 60 * 60 * 1000;

      // Re-prompt if tab was left backgrounded/inactive for >= 1 hr or >= 1 hr since last prompt
      if ((lastActive > 0 && now - lastActive >= oneHour) || (lastPrompt > 0 && now - lastPrompt >= oneHour)) {
        this.openTrackPrompt();
      } else {
        localStorage.setItem('lastUserActiveTime', now.toString());
      }
    } else {
      localStorage.setItem('lastUserActiveTime', Date.now().toString());
    }
  };

  private onWindowFocus = () => {
    if (document.visibilityState === 'visible') {
      this.onVisibilityChange();
    }
  };

  private onUserActivity = () => {
    const now = Date.now();
    if (now - this.lastActiveUpdate > 60000) {
      this.lastActiveUpdate = now;
      localStorage.setItem('lastUserActiveTime', now.toString());
    }
  };

  private onKeydown = (e: KeyboardEvent) => {
    this.onUserActivity();
    if (e.key === 'Escape') {
      if (this.showPremiumStatusModal) {
        this.closePremiumStatusModal();
      } else if (this.showTrackPrompt) {
        this.closeTrackPrompt();
      }
    }
  };

  loadUserData() {
    this.tracker.getDashboard().subscribe({
      next: (res: any) => {
        if (res?.user) {
          this.userName = res.user.name || 'User';
          this.userEmoji = res.user.emoji || '🌱';
          this.hydrationService.syncWithAccount({
            enabled: res.user.hydrationEnabled,
            soundEnabled: res.user.hydrationSoundEnabled,
            intervalMinutes: res.user.hydrationIntervalMinutes
          });
        }
      },
      error: (err) => {
        if (err.status === 401) {
          this.tracker.removeToken();
          this.router.navigate(['/login']);
        }
      }
    });
  }

  async logout() {
    const confirmed = await this.modalService.confirm(
      'Sign Out',
      'Are you sure you want to log out of your Discipline Tracker session?',
      'Logout',
      true
    );

    if (confirmed) {
      this.tracker.removeToken();
      this.router.navigate(['/login']);
    }
  }
}
