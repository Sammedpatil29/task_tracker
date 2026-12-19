import { Injectable } from '@angular/core';
import { Capacitor, PluginListenerHandle } from '@capacitor/core';
import { AdMob, RewardAdPluginEvents } from '@capacitor-community/admob';
import { BehaviorSubject } from 'rxjs';

export interface AdRewardResult {
  success: boolean;
  rewarded: boolean;
  dismissed?: boolean;
  type?: string;
  amount?: number;
  message?: string;
}

@Injectable({
  providedIn: 'root'
})
export class AdmobService {
  // Google AdMob Rewarded Ad Unit ID
  public readonly REWARDED_AD_UNIT_ID = 'ca-app-pub-3473476447894688/1952605796';
  public readonly GOOGLE_TEST_REWARDED_ID = 'ca-app-pub-3940256099942544/5224354917';

  private isInitialized = false;
  private isAdLoadingSubject = new BehaviorSubject<boolean>(false);
  public isAdLoading$ = this.isAdLoadingSubject.asObservable();

  constructor() {
    if (Capacitor.isNativePlatform()) {
      this.initNativeAdMob().catch((err) => {
        console.warn('⚠️ [AdMob] Initial setup deferred:', err);
      });
    }
  }

  public isNative(): boolean {
    return Capacitor.isNativePlatform();
  }

  /**
   * Initialize native Google Mobile Ads SDK
   */
  public async initNativeAdMob(): Promise<void> {
    if (!this.isNative() || this.isInitialized) return;

    try {
      await AdMob.initialize({
        initializeForTesting: false
      });
      this.isInitialized = true;
      console.log('✅ [AdMob] Native Google Mobile Ads initialized.');

      // Setup listeners for reward events
      AdMob.addListener(RewardAdPluginEvents.Rewarded, (reward) => {
        console.log('🎁 [AdMob] Reward granted event:', reward);
      });
    } catch (error) {
      console.warn('⚠️ [AdMob] Native initialization notice:', error);
    }
  }

  /**
   * Show Rewarded Ad.
   * On Native Android: prepares and presents Google AdMob Rewarded Video.
   * On Web/Desktop or fallback: returns fallback flag so interactive simulated player takes over.
   */
  public async showRewardedAd(): Promise<AdRewardResult> {
    if (!this.isNative()) {
      console.log('ℹ️ [AdMob] Web environment detected - interactive simulation available.');
      return {
        success: true,
        rewarded: true,
        type: 'web_simulation',
        amount: 1,
        message: 'Web simulated ad completed'
      };
    }

    this.isAdLoadingSubject.next(true);

    let dismissedHandle: PluginListenerHandle | null = null;
    let failedHandle: PluginListenerHandle | null = null;
    let dismissTimer: any = null;

    const cleanup = async () => {
      if (dismissTimer) {
        clearTimeout(dismissTimer);
        dismissTimer = null;
      }
      await Promise.allSettled([
        dismissedHandle ? dismissedHandle.remove() : Promise.resolve(),
        failedHandle ? failedHandle.remove() : Promise.resolve()
      ]);
      dismissedHandle = null;
      failedHandle = null;
    };

    try {
      if (!this.isInitialized) {
        await this.initNativeAdMob();
      }

      console.log('🎯 [AdMob] Preparing native rewarded ad:', this.REWARDED_AD_UNIT_ID);
      await AdMob.prepareRewardVideoAd({
        adId: this.REWARDED_AD_UNIT_ID,
        isTesting: false
      });

      const result = await new Promise<AdRewardResult>(async (resolve) => {
        let settled = false;

        const finish = (res: AdRewardResult) => {
          if (settled) return;
          settled = true;
          this.isAdLoadingSubject.next(false);
          cleanup();
          resolve(res);
        };

        try {
          dismissedHandle = await AdMob.addListener(RewardAdPluginEvents.Dismissed, () => {
            // Delay briefly so a concurrent Rewarded resolution is not pre-empted
            dismissTimer = setTimeout(() => {
              finish({
                success: false,
                rewarded: false,
                dismissed: true,
                message: 'Ad closed before reward was earned'
              });
            }, 250);
          });

          failedHandle = await AdMob.addListener(RewardAdPluginEvents.FailedToShow, (error: any) => {
            finish({
              success: false,
              rewarded: false,
              message: error?.message || 'Failed to display native ad'
            });
          });

          const rewardItem = await AdMob.showRewardVideoAd();
          console.log('🎁 [AdMob] User successfully completed reward ad:', rewardItem);
          finish({
            success: true,
            rewarded: true,
            type: rewardItem?.type || 'DailyAccess',
            amount: rewardItem?.amount || 1
          });
        } catch (showError: any) {
          console.error('❌ [AdMob] Native reward ad failed or dismissed:', showError);
          finish({
            success: false,
            rewarded: false,
            message: showError?.message || 'Failed to display native ad'
          });
        }
      });

      return result;
    } catch (error: any) {
      console.error('❌ [AdMob] Native reward ad failed or dismissed:', error);
      await cleanup();
      this.isAdLoadingSubject.next(false);

      // Graceful fallback for test devices without Google Play Services or network issues
      return {
        success: false,
        rewarded: false,
        message: error?.message || 'Failed to display native ad'
      };
    }
  }
}

