package expo.modules.nothingglyph

import android.app.Notification
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.graphics.Color
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.util.Log
import androidx.annotation.RequiresApi

private const val TAG = "LiveProgress"
private const val NOTIFICATION_ID = 7125
private const val TICK_MS = 30_000L
private const val SCALE = 1000

/**
 * কাজ চলার সময় "Live Update" নোটিফিকেশন। অ্যাপ আড়ালে বা স্ক্রিন বন্ধ থাকলেও
 * চলে; Nothing OS এটা দেখেই Glyph Progress আলো জ্বালায়। হিসাব রাখা এর কাজ না:
 * শুধু শুরুর সময় থেকে অগ্রগতি দেখায়, আর until-এ নিজেই থেমে যায়।
 */
@RequiresApi(36)
class LiveProgressService : Service() {
  private val main = Handler(Looper.getMainLooper())
  private var wakeLock: PowerManager.WakeLock? = null
  private var spec: Intent? = null

  private val tick = object : Runnable {
    override fun run() {
      val s = spec ?: return
      val now = System.currentTimeMillis()
      val until = s.getLongExtra("until", 0)
      if (now >= until) {
        finish()
        return
      }
      try {
        getSystemService(NotificationManager::class.java).notify(NOTIFICATION_ID, build(s, now))
      } catch (e: Throwable) {
        Log.w(TAG, e.toString())
      }
      main.postDelayed(this, minOf(TICK_MS, until - now))
    }
  }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    if (intent == null) {
      finish()
      return START_NOT_STICKY
    }
    spec = intent
    current = this
    val now = System.currentTimeMillis()
    try {
      val notification = build(intent, now)
      startForeground(NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
      val nm = getSystemService(NotificationManager::class.java)
      Log.i(TAG, "started promotable=${notification.hasPromotableCharacteristics()} allowed=${nm.canPostPromotedNotifications()}")
    } catch (e: Throwable) {
      Log.w(TAG, e.toString())
      finish()
      return START_NOT_STICKY
    }
    holdCpu(intent.getLongExtra("until", 0) - now)
    main.removeCallbacks(tick)
    main.post(tick)
    return START_REDELIVER_INTENT
  }

  override fun onDestroy() {
    if (current === this) current = null
    main.removeCallbacks(tick)
    releaseCpu()
    super.onDestroy()
  }

  private fun finish() {
    if (current === this) current = null
    spec = null
    main.removeCallbacks(tick)
    releaseCpu()
    stopForeground(STOP_FOREGROUND_REMOVE)
    stopSelf()
  }

  /** স্ক্রিন বন্ধ থাকলেও যেন অগ্রগতি এগোয়; until-এর পরে নিজেই ছাড়ে */
  private fun holdCpu(ms: Long) {
    releaseCpu()
    if (ms <= 0) return
    wakeLock = getSystemService(PowerManager::class.java)
      .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "betterlife:progress")
      .apply { acquire(ms) }
  }

  private fun releaseCpu() {
    wakeLock?.let { if (it.isHeld) it.release() }
    wakeLock = null
  }

  private fun build(s: Intent, now: Long): Notification {
    val step = s.getLongExtra("step", 1).coerceAtLeast(1)
    val into = (now - s.getLongExtra("start", now)).coerceAtLeast(0) % step
    val icon = resources.getIdentifier("notification_icon", "drawable", packageName)
    val open = packageManager.getLaunchIntentForPackage(packageName)?.let {
      PendingIntent.getActivity(this, 0, it, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
    }
    val accent = Color.rgb(0x42, 0x54, 0xC5)
    val notification = Notification.Builder(this, s.getStringExtra("channel"))
      .setSmallIcon(if (icon != 0) icon else applicationInfo.icon)
      .setContentTitle(s.getStringExtra("title"))
      .setContentText(s.getStringExtra("text"))
      .setContentIntent(open)
      .setColor(accent)
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .setCategory(Notification.CATEGORY_PROGRESS)
      .setVisibility(Notification.VISIBILITY_PUBLIC)
      .setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE)
      // ব্লকের বাকি সময় ফোন নিজেই গোনে
      .setShowWhen(true)
      .setWhen(now - into + step)
      .setUsesChronometer(true)
      .setChronometerCountDown(true)
      .setStyle(
        Notification.ProgressStyle()
          .addProgressSegment(Notification.ProgressStyle.Segment(SCALE).setColor(accent))
          .setProgress((into * SCALE / step).toInt())
      )
    // Builder-এর মেথডটা ৩৬.১-এ এসেছে; এই extra ৩৬.০-তেও চলে
    notification.extras.putBoolean("android.requestPromotedOngoing", true)
    return notification.build()
  }

  companion object {
    /** সব অ্যাক্সেস main thread-এ */
    private var current: LiveProgressService? = null

    val running: Boolean get() = current != null

    /** পরের টিকের অপেক্ষা না করে এখনই আবার জানায়, যাতে ফোন আলোটা আবার আঁকে */
    fun refresh() {
      val s = current ?: return
      s.main.removeCallbacks(s.tick)
      s.main.post(s.tick)
    }

    fun supported(): Boolean = Build.VERSION.SDK_INT >= 36

    fun start(context: Context, channel: String, title: String, text: String, start: Long, step: Long, until: Long): Boolean = try {
      context.startForegroundService(
        Intent(context, LiveProgressService::class.java)
          .putExtra("channel", channel)
          .putExtra("title", title)
          .putExtra("text", text)
          .putExtra("start", start)
          .putExtra("step", step)
          .putExtra("until", until)
      )
      true
    } catch (e: Throwable) {
      // আড়াল থেকে শুরু করা নিষেধ হতে পারে; তখন সাধারণ নোটিফিকেশনই থাকবে
      Log.w(TAG, e.toString())
      false
    }

    fun stop(context: Context) {
      context.stopService(Intent(context, LiveProgressService::class.java))
    }
  }
}
