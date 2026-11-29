package com.example.tvlauncher

import android.os.Bundle
import androidx.appcompat.app.AppCompatActivity
import androidx.recyclerview.widget.GridLayoutManager
import com.example.tvlauncher.databinding.ActivityMainBinding

class MainActivity : AppCompatActivity() {

    private lateinit var binding: ActivityMainBinding

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        binding = ActivityMainBinding.inflate(layoutInflater)
        setContentView(binding.root)

        val apps = AppRepository(this).launchableApps()
        binding.grid.layoutManager = GridLayoutManager(this, 6)
        binding.grid.adapter = AppAdapter(apps)
        binding.grid.post { binding.grid.getChildAt(0)?.requestFocus() }
    }
}
