package com.example.tvlauncher

import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager

/** Lista os apps com ícone para TV (LEANBACK_LAUNCHER), exceto o próprio launcher. */
class AppRepository(private val context: Context) {

    fun launchableApps(): List<AppInfo> {
        val pm: PackageManager = context.packageManager
        val intent = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LEANBACK_LAUNCHER)
        return pm.queryIntentActivities(intent, 0)
            .asSequence()
            .filter { it.activityInfo.packageName != context.packageName }
            .map { ri ->
                AppInfo(
                    label = ri.loadLabel(pm).toString(),
                    packageName = ri.activityInfo.packageName,
                    activity = android.content.ComponentName(ri.activityInfo.packageName, ri.activityInfo.name)
                )
            }
            .sortedBy { it.label.lowercase() }
            .toList()
    }
}
