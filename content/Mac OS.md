---
tags:
  - mac
---
# Mac OS

## Showing hidden files in Finder

Show hidden files:

```shell
defaults write com.apple.finder AppleShowAllFiles -bool true
osascript -e 'tell application "Finder" to quit'
open -a Finder
```

Hide them again:

```shell
defaults write com.apple.finder AppleShowAllFiles -bool false
osascript -e 'tell application "Finder" to quit'
open -a Finder
```

## Moving files

Files and Folders (Moving Instead of Copying)

macOS does not use a direct "Cut" command for files in Finder. Instead, it uses a **Move** command after copying:

- **Keyboard Shortcut:** Select the file, press **Command + C**, go to the new folder, and press **Command + Option + V** (Move Item Here).

- **Right-Click Menu:** Select the file and right-click to **Copy**. Go to the destination folder, right-click, press and hold the **Option** key, and click **Move Item Here**.