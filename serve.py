#!/usr/bin/env python3
"""Compatibility entry point for the deployed service and macOS launcher."""
from backend.server import launch

if __name__ == "__main__":
    launch()
