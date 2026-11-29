package com.example.tvlauncher

import android.content.ComponentName

/** Um app que aparece na grade. Guarda só o necessário, o ícone é carregado sob demanda. */
data class AppInfo(val label: String, val packageName: String, val activity: ComponentName)
