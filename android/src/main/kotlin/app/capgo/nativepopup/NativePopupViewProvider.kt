package app.capgo.nativepopup

import android.content.Context
import android.content.res.Configuration
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Path
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.view.Gravity
import android.view.View
import android.widget.Button
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView
import app.capgo.nativesurface.core.NativeViewProvider

private data class AndroidPopupPalette(
    val cardBg: Int,
    val borderColor: Int,
    val titleColor: Int,
    val messageColor: Int,
    val badgeBg: Int,
    val badgeText: Int,
    val accentBg: Int,
    val accentText: Int,
    val cancelBg: Int,
    val cancelText: Int,
    val destructiveBg: Int,
    val destructiveText: Int,
    val dividerColor: Int
) {
    companion object {
        fun resolve(context: Context, theme: NativePopupTheme): AndroidPopupPalette {
            val nightMode = context.resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK
            val isDark = when (theme) {
                NativePopupTheme.DARK -> true
                NativePopupTheme.LIGHT -> false
                NativePopupTheme.AUTO -> nightMode != Configuration.UI_MODE_NIGHT_NO
            }
            return if (isDark) {
                AndroidPopupPalette(
                    cardBg = Color.argb(232, 17, 24, 39),
                    borderColor = Color.argb(110, 148, 163, 184),
                    titleColor = Color.rgb(248, 250, 252),
                    messageColor = Color.argb(210, 226, 232, 240),
                    badgeBg = Color.argb(48, 56, 189, 248),
                    badgeText = Color.rgb(125, 211, 252),
                    accentBg = Color.rgb(14, 165, 233),
                    accentText = Color.rgb(125, 211, 252),
                    cancelBg = Color.argb(52, 148, 163, 184),
                    cancelText = Color.rgb(226, 232, 240),
                    destructiveBg = Color.rgb(239, 68, 68),
                    destructiveText = Color.rgb(248, 113, 113),
                    dividerColor = Color.argb(56, 148, 163, 184)
                )
            } else {
                AndroidPopupPalette(
                    cardBg = Color.argb(242, 248, 250, 252),
                    borderColor = Color.argb(45, 15, 23, 42),
                    titleColor = Color.rgb(15, 23, 42),
                    messageColor = Color.argb(220, 51, 65, 85),
                    badgeBg = Color.argb(36, 14, 165, 233),
                    badgeText = Color.rgb(3, 105, 161),
                    accentBg = Color.rgb(2, 132, 199),
                    accentText = Color.rgb(2, 132, 199),
                    cancelBg = Color.argb(24, 15, 23, 42),
                    cancelText = Color.rgb(51, 65, 85),
                    destructiveBg = Color.rgb(239, 68, 68),
                    destructiveText = Color.rgb(220, 38, 38),
                    dividerColor = Color.argb(34, 15, 23, 42)
                )
            }
        }
    }
}

private class PopoverArrowView(context: Context, private val fillColor: Int, private val strokeColor: Int) : View(context) {
    private val fillPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = fillColor
        style = Paint.Style.FILL
    }
    private val strokePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = strokeColor
        style = Paint.Style.STROKE
        strokeWidth = 2.5f
    }
    private val path = Path()

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        val midX = width / 2f
        val h = height.toFloat()
        val halfBase = (h * 0.9f).coerceAtMost(width / 2f)
        path.reset()
        path.moveTo(midX, 2f)
        path.lineTo(midX + halfBase, h)
        path.lineTo(midX - halfBase, h)
        path.close()
        canvas.drawPath(path, fillPaint)
        canvas.drawPath(path, strokePaint)
    }
}

class NativePopupContainerView(
    context: Context,
    val surfaceId: String,
    initialConfiguration: NativePopupConfiguration
) : FrameLayout(context) {

    var configuration: NativePopupConfiguration = initialConfiguration
        private set

    init {
        setBackgroundColor(Color.TRANSPARENT)
        rebuildLayout()
    }

    fun apply(next: NativePopupConfiguration) {
        configuration = next
        rebuildLayout()
    }

    private fun dp(value: Int): Int {
        val density = resources.displayMetrics.density.coerceAtLeast(1f)
        return (value * density).toInt()
    }

    private fun dpF(value: Int): Float {
        val density = resources.displayMetrics.density.coerceAtLeast(1f)
        return value * density
    }

    private fun rebuildLayout() {
        removeAllViews()
        visibility = if (configuration.visible) View.VISIBLE else View.INVISIBLE
        if (!configuration.visible) {
            requestLayout()
            invalidate()
            return
        }

        val palette = AndroidPopupPalette.resolve(context, configuration.theme)
        when (configuration.style) {
            NativePopupStyle.GLASS_CARD -> buildGlassCard(palette)
            NativePopupStyle.POPOVER -> buildPopover(palette)
            NativePopupStyle.ACTION_SHEET -> buildActionSheet(palette)
            NativePopupStyle.CONTEXT_MENU -> buildContextMenu(palette)
            NativePopupStyle.ALERT -> buildAlert(palette)
        }
        requestLayout()
        invalidate()
    }

    private fun makeCardDrawable(radiusDp: Int, palette: AndroidPopupPalette): GradientDrawable {
        return GradientDrawable().apply {
            setColor(palette.cardBg)
            cornerRadius = dpF(radiusDp)
            setStroke(dp(1).coerceAtLeast(2), palette.borderColor)
        }
    }

    private fun buildGlassCard(palette: AndroidPopupPalette) {
        val card = LinearLayout(context).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_HORIZONTAL
            setPadding(dp(20), dp(20), dp(20), dp(20))
            background = makeCardDrawable(22, palette)
            elevation = dpF(8)
        }

        appendHeader(card, Gravity.CENTER, palette)
        for (action in configuration.actions) {
            card.addView(makePillButton(action, palette, topMarginDp = 8))
        }

        val lp = LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.WRAP_CONTENT, Gravity.CENTER).apply {
            setMargins(dp(16), dp(12), dp(16), dp(12))
        }
        addView(card, lp)
    }

    private fun buildPopover(palette: AndroidPopupPalette) {
        val wrapper = LinearLayout(context).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_HORIZONTAL
        }

        val arrow = PopoverArrowView(context, palette.cardBg, palette.borderColor)
        wrapper.addView(arrow, LinearLayout.LayoutParams(dp(36), dp(14)))

        val card = LinearLayout(context).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.START
            setPadding(dp(18), dp(16), dp(18), dp(16))
            background = makeCardDrawable(16, palette)
            elevation = dpF(8)
        }

        appendHeader(card, Gravity.START, palette)
        for (action in configuration.actions) {
            card.addView(makePillButton(action, palette, topMarginDp = 8))
        }

        wrapper.addView(
            card,
            LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT)
        )

        val lp = LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.WRAP_CONTENT, Gravity.TOP or Gravity.CENTER_HORIZONTAL).apply {
            setMargins(dp(16), dp(10), dp(16), dp(12))
        }
        addView(wrapper, lp)
    }

    private fun buildActionSheet(palette: AndroidPopupPalette) {
        val cancelActions = configuration.actions.filter { it.role == NativePopupActionRole.CANCEL }
        val primaryActions = configuration.actions.filter { it.role != NativePopupActionRole.CANCEL }

        val outer = LinearLayout(context).apply {
            orientation = LinearLayout.VERTICAL
        }

        val sheet = LinearLayout(context).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_HORIZONTAL
            background = makeCardDrawable(18, palette)
            elevation = dpF(8)
        }

        val handle = View(context).apply {
            background = GradientDrawable().apply {
                setColor(palette.dividerColor)
                cornerRadius = dpF(3)
            }
        }
        sheet.addView(
            handle,
            LinearLayout.LayoutParams(dp(40), dp(4)).apply {
                topMargin = dp(10)
                bottomMargin = dp(6)
            }
        )

        val headerBox = LinearLayout(context).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_HORIZONTAL
            setPadding(dp(16), dp(4), dp(16), dp(12))
        }
        appendHeader(headerBox, Gravity.CENTER, palette)
        sheet.addView(
            headerBox,
            LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT)
        )

        for (action in primaryActions) {
            sheet.addView(makeDivider(palette))
            sheet.addView(makeRowButton(action, centered = true, isBold = false, palette = palette))
        }

        outer.addView(
            sheet,
            LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT)
        )

        val cancelAction = cancelActions.firstOrNull()
        if (cancelAction != null) {
            val cancelCard = FrameLayout(context).apply {
                background = makeCardDrawable(16, palette)
                elevation = dpF(6)
            }
            cancelCard.addView(
                makeRowButton(cancelAction, centered = true, isBold = true, palette = palette),
                LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.WRAP_CONTENT)
            )
            outer.addView(
                cancelCard,
                LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT).apply {
                    topMargin = dp(10)
                }
            )
        }

        val lp = LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.WRAP_CONTENT, Gravity.BOTTOM).apply {
            setMargins(dp(12), dp(8), dp(12), dp(12))
        }
        addView(outer, lp)
    }

    private fun buildContextMenu(palette: AndroidPopupPalette) {
        val card = LinearLayout(context).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(0, dp(4), 0, dp(4))
            background = makeCardDrawable(16, palette)
            elevation = dpF(8)
        }

        if (configuration.title.isNotEmpty()) {
            val header = TextView(context).apply {
                text = configuration.title
                textSize = 12f
                setTypeface(typeface, Typeface.BOLD)
                setTextColor(palette.messageColor)
                setPadding(dp(16), dp(10), dp(16), dp(8))
            }
            card.addView(header)
        }

        for ((index, action) in configuration.actions.withIndex()) {
            if (index > 0 || configuration.title.isNotEmpty()) {
                card.addView(makeDivider(palette))
            }
            card.addView(makeRowButton(action, centered = false, isBold = false, palette = palette))
        }

        val lp = LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.WRAP_CONTENT, Gravity.CENTER).apply {
            setMargins(dp(28), dp(12), dp(28), dp(12))
        }
        addView(card, lp)
    }

    private fun buildAlert(palette: AndroidPopupPalette) {
        val card = LinearLayout(context).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_HORIZONTAL
            background = makeCardDrawable(18, palette)
            elevation = dpF(10)
        }

        val body = LinearLayout(context).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_HORIZONTAL
            setPadding(dp(18), dp(18), dp(18), dp(16))
        }
        appendHeader(body, Gravity.CENTER, palette)
        card.addView(
            body,
            LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT)
        )

        if (configuration.actions.isNotEmpty()) {
            card.addView(makeDivider(palette))
        }

        if (configuration.actions.size == 2) {
            val row = LinearLayout(context).apply {
                orientation = LinearLayout.HORIZONTAL
            }
            val first = makeRowButton(configuration.actions[0], centered = true, isBold = false, palette = palette)
            val second = makeRowButton(configuration.actions[1], centered = true, isBold = true, palette = palette)
            row.addView(first, LinearLayout.LayoutParams(0, dp(46), 1f))
            row.addView(
                View(context).apply { setBackgroundColor(palette.dividerColor) },
                LinearLayout.LayoutParams(dp(1).coerceAtLeast(1), LinearLayout.LayoutParams.MATCH_PARENT)
            )
            row.addView(second, LinearLayout.LayoutParams(0, dp(46), 1f))
            card.addView(
                row,
                LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT)
            )
        } else {
            for ((index, action) in configuration.actions.withIndex()) {
                if (index > 0) {
                    card.addView(makeDivider(palette))
                }
                card.addView(makeRowButton(action, centered = true, isBold = false, palette = palette))
            }
        }

        val lp = LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.WRAP_CONTENT, Gravity.CENTER).apply {
            setMargins(dp(24), dp(12), dp(24), dp(12))
        }
        addView(card, lp)
    }

    private fun appendHeader(parent: LinearLayout, textGravity: Int, palette: AndroidPopupPalette) {
        if (configuration.badge.isNotEmpty()) {
            val badge = TextView(context).apply {
                text = configuration.badge.uppercase()
                textSize = 10f
                setTypeface(typeface, Typeface.BOLD)
                setTextColor(palette.badgeText)
                gravity = textGravity
                setPadding(dp(10), dp(4), dp(10), dp(4))
                background = GradientDrawable().apply {
                    setColor(palette.badgeBg)
                    cornerRadius = dpF(10)
                }
            }
            parent.addView(
                badge,
                LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT).apply {
                    gravity = textGravity
                    bottomMargin = dp(6)
                }
            )
        }

        if (configuration.title.isNotEmpty()) {
            val titleView = TextView(context).apply {
                text = configuration.title
                textSize = 17f
                setTypeface(typeface, Typeface.BOLD)
                setTextColor(palette.titleColor)
                gravity = textGravity
                setPadding(0, dp(2), 0, dp(4))
            }
            parent.addView(
                titleView,
                LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT)
            )
        }

        if (configuration.message.isNotEmpty()) {
            val messageView = TextView(context).apply {
                text = configuration.message
                textSize = 13f
                setTextColor(palette.messageColor)
                gravity = textGravity
                setPadding(0, dp(2), 0, dp(8))
            }
            parent.addView(
                messageView,
                LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT)
            )
        }
    }

    private fun makePillButton(
        action: NativePopupAction,
        palette: AndroidPopupPalette,
        topMarginDp: Int
    ): Button {
        val (bgColor, fgColor) = when (action.role) {
            NativePopupActionRole.DESTRUCTIVE -> palette.destructiveBg to Color.WHITE
            NativePopupActionRole.CANCEL -> palette.cancelBg to palette.cancelText
            NativePopupActionRole.DEFAULT -> palette.accentBg to Color.WHITE
        }

        return Button(context).apply {
            text = action.title
            isAllCaps = false
            textSize = 14f
            setTypeface(typeface, Typeface.BOLD)
            setTextColor(fgColor)
            stateListAnimator = null
            background = GradientDrawable().apply {
                setColor(bgColor)
                cornerRadius = dpF(12)
            }
            layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(42)).apply {
                topMargin = dp(topMarginDp)
            }
            setOnClickListener {
                NativePopupStore.emitAction(surfaceId, action.id, action.title)
            }
        }
    }

    private fun makeRowButton(
        action: NativePopupAction,
        centered: Boolean,
        isBold: Boolean,
        palette: AndroidPopupPalette
    ): Button {
        val textColor = when (action.role) {
            NativePopupActionRole.DESTRUCTIVE -> palette.destructiveText
            NativePopupActionRole.CANCEL -> palette.cancelText
            NativePopupActionRole.DEFAULT -> if (centered) palette.accentText else palette.titleColor
        }

        return Button(context).apply {
            text = action.title
            isAllCaps = false
            textSize = 15f
            gravity = if (centered) Gravity.CENTER else (Gravity.START or Gravity.CENTER_VERTICAL)
            setPadding(dp(16), 0, dp(16), 0)
            setTypeface(typeface, if (isBold || action.role == NativePopupActionRole.DEFAULT) Typeface.BOLD else Typeface.NORMAL)
            setTextColor(textColor)
            setBackgroundColor(Color.TRANSPARENT)
            stateListAnimator = null
            layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(44))
            setOnClickListener {
                NativePopupStore.emitAction(surfaceId, action.id, action.title)
            }
        }
    }

    private fun makeDivider(palette: AndroidPopupPalette): View {
        return View(context).apply {
            setBackgroundColor(palette.dividerColor)
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                dp(1).coerceAtLeast(1)
            )
        }
    }
}

class NativePopupViewProvider : NativeViewProvider {
    override val viewType: String = "native-popup-view"

    override fun createView(context: Context, surfaceId: String, options: Map<String, String>): View {
        val config = NativePopupStore.getDefaultConfiguration().applying(options)
        val view = NativePopupContainerView(context, surfaceId, config)
        NativePopupStore.registerView(surfaceId, view)
        return view
    }

    override fun destroyView(surfaceId: String, view: View) {
        NativePopupStore.unregisterView(surfaceId)
    }
}
