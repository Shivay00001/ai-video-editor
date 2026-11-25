#!/usr/bin/env python3
"""Sim tests for AI Video Editor — runs the node pure-logic + DOM-stub suites."""
import subprocess, sys, os
HERE = os.path.dirname(os.path.abspath(__file__))

def run(cmd):
    r = subprocess.run(cmd, cwd=HERE, capture_output=True, text=True)
    print(r.stdout.strip())
    if r.stderr.strip():
        print(r.stderr.strip())
    return r.returncode

total_fail = 0
total_fail += run(["node", "test_pure.js"])
total_fail += run(["node", "test_dom.js"])
print("SIM TOTAL: " + ("ALL PASS" if total_fail == 0 else f"{total_fail} SUITE(S) FAILED"))
sys.exit(total_fail)
