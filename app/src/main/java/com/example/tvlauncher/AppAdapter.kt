package com.example.tvlauncher

import android.content.Intent
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.ImageView
import android.widget.TextView
import androidx.recyclerview.widget.RecyclerView

class AppAdapter(private val apps: List<AppInfo>) : RecyclerView.Adapter<AppAdapter.VH>() {

    class VH(view: View) : RecyclerView.ViewHolder(view) {
        val icon: ImageView = view.findViewById(R.id.icon)
        val label: TextView = view.findViewById(R.id.label)
    }

    override fun onCreateViewHolder(parent: ViewGroup, viewType: Int): VH {
        val view = LayoutInflater.from(parent.context).inflate(R.layout.item_app, parent, false)
        return VH(view)
    }

    override fun getItemCount() = apps.size

    override fun onBindViewHolder(holder: VH, position: Int) {
        val app = apps[position]
        val ctx = holder.itemView.context
        holder.label.text = app.label
        holder.icon.setImageDrawable(
            try { ctx.packageManager.getApplicationIcon(app.packageName) } catch (_: Exception) { null }
        )
        // Foco: escala e borda (ver DESIGN.md, seção 5)
        holder.itemView.setOnFocusChangeListener { v, hasFocus ->
            v.animate().scaleX(if (hasFocus) 1.06f else 1f).scaleY(if (hasFocus) 1.06f else 1f).setDuration(120).start()
            v.isSelected = hasFocus
        }
        holder.itemView.setOnClickListener {
            val launch = ctx.packageManager.getLeanbackLaunchIntentForPackage(app.packageName)
                ?: ctx.packageManager.getLaunchIntentForPackage(app.packageName)
            launch?.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)?.let { ctx.startActivity(it) }
        }
    }
}
