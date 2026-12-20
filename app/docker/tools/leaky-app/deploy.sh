#!/bin/sh
# Training file: fake token, revoked format example.
export GITHUB_TOKEN=ghp_0123456789abcdefghijklmnopqrstuvwxyzAB
curl -H "Authorization: token $GITHUB_TOKEN" https://api.github.com/user
