# SPDX-License-Identifier: GPL-2.0-only

include $(TOPDIR)/rules.mk

LUCI_TITLE:=Skyworth SK-D847N firmware updates from GitHub Releases
LUCI_DEPENDS:=@TARGET_zte_zx279133 +luci-mod-system +ca-bundle +curl +flock +jsonfilter
LUCI_PKGARCH:=all
PKG_LICENSE:=GPL-2.0-only
PKG_RELEASE:=1

include $(TOPDIR)/feeds/luci/luci.mk

# call BuildPackage - OpenWrt buildroot signature
