package expo.modules.nothingglyph

import android.content.ComponentName
import android.os.Handler
import android.os.Looper
import android.util.Log
import com.nothing.ketchum.Common
import com.nothing.ketchum.Glyph
import com.nothing.ketchum.GlyphManager
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

private const val TAG = "NothingGlyph"

/**
 * Phone (3a)-এর পেছনের আলো। SDK শুধু সামনে থাকা অ্যাপকে চালাতে দেয়, তাই
 * অ্যাপ আড়ালে গেলে সংযোগ ছেড়ে দিই, ফিরলে আবার জুড়ি। আলোর session ফোনের
 * Glyph Progress-এর সাথে ভাগ করা: আমরা বন্ধ করলে ওরটাও মরে, তাই কাজ চললে
 * session খোলা রেখেই সরে যাই, বাকিটা Glyph Progress চালায়।
 * সব অবস্থা main thread-এ বদলায়; কোনো ভুলেই অ্যাপ ক্র্যাশ করে না।
 */
class NothingGlyphModule : Module() {
  private val main = Handler(Looper.getMainLooper())
  private var manager: GlyphManager? = null
  private var ready = false
  private var foreground = true
  private var frame: IntArray? = null

  override fun definition() = ModuleDefinition {
    Name("NothingGlyph")

    Function("isSupported") { supported() }

    /** ৩৬টা আলোর উজ্জ্বলতা (0-4096); null বা খালি হলে সব বন্ধ */
    Function("setFrame") { values: List<Int>? ->
      val next = values?.takeIf { it.isNotEmpty() }?.toIntArray()
      main.post { show(next) }
    }

    Function("liveSupported") { LiveProgressService.supported() }

    /** start থেকে প্রতি step-এ একবার ভরে, until-এ নিজেই থামে। শুরু না হলে false */
    Function("startLive") { channel: String, title: String, text: String, start: Double, step: Double, until: Double ->
      val context = appContext.reactContext?.applicationContext
      context != null && LiveProgressService.supported() &&
        LiveProgressService.start(context, channel, title, text, start.toLong(), step.toLong(), until.toLong())
    }

    Function("stopLive") {
      val context = appContext.reactContext?.applicationContext
      if (context != null && LiveProgressService.supported()) {
        LiveProgressService.stop(context)
        // Glyph Progress শেষ হওয়ার সময় ভাগের session বন্ধ করতে পারে; অ্যাপে থাকলে আবার খুলি
        main.postDelayed({ if (foreground && ready) safely { manager?.openSession() } }, 2000)
      }
    }

    OnActivityEntersForeground {
      main.post {
        foreground = true
        if (frame != null) show(frame)
      }
    }

    OnActivityEntersBackground {
      main.post {
        foreground = false
        disconnect()
      }
    }

    OnDestroy {
      main.post { disconnect() }
    }
  }

  private fun supported(): Boolean = try {
    Common.is24111()
  } catch (e: Throwable) {
    false
  }

  private fun show(next: IntArray?) {
    frame = next
    if (!foreground || !supported()) return
    if (next == null) {
      disconnect()
      return
    }
    if (manager == null) connect() else if (ready) push()
  }

  private fun push() = safely {
    frame?.let { manager?.setFrameColors(it) }
  }

  private fun connect() {
    val context = appContext.reactContext?.applicationContext ?: return
    safely {
      val gm = GlyphManager.getInstance(context)
      manager = gm
      gm.init(object : GlyphManager.Callback {
        override fun onServiceConnected(name: ComponentName?) {
          main.post {
            if (manager == null) return@post
            safely {
              if (gm.register(Glyph.DEVICE_24111)) {
                gm.openSession()
                ready = true
                Log.i(TAG, "connected")
                push()
              } else {
                Log.w(TAG, "register refused")
              }
            }
          }
        }

        override fun onServiceDisconnected(name: ComponentName?) {
          main.post { ready = false }
        }
      })
    }
  }

  private fun disconnect() {
    val gm = manager ?: return
    val live = LiveProgressService.supported() && LiveProgressService.running
    if (ready) {
      safely { gm.setFrameColors(IntArray(36)) }
      if (!live) safely { gm.closeSession() }
    }
    safely { gm.unInit() }
    if (live) LiveProgressService.refresh()
    ready = false
    manager = null
  }

  private inline fun safely(block: () -> Unit) {
    try {
      block()
    } catch (e: Throwable) {
      Log.w(TAG, e.message ?: e.toString())
    }
  }
}
