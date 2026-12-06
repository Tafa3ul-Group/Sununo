import {
  SolarCalendarMinimalisticBold,
  SolarClockCircleBold,
  SolarCloseBold,
  SolarCloseCircleBold,
  SolarFireBold,
  SolarHeartBold,
  SolarHeartLinear,
  SolarHome2Bold,
  SolarMagnifierBold,
  SolarMapBoldDuotone,
  SolarMapPointBold,
  SolarMapPointWaveBoldDuotone,
  SolarMoonBold,
  SolarSettingsBold,
  SolarShareBold,
  SolarStarBold,
  SolarSunBold,
  SolarTreeBold,
  SolarUsersGroupBold,
  SolarWaterBold,
  SolarWidgetBold,
  SolarWifiBold,
  SolarWindBold,
} from "@/components/icons/solar-icons";
import { ThemedText } from "@/components/themed-text";
import { CircleBackButton } from "@/components/ui/circle-back-button";
import { AppMap } from "@/components/user/app-map";
import { MapResultCardSkeleton } from "@/components/ui/skeleton-loader";
import {
  MAP_RESULT_CARD_INSET,
  MapResultCard,
} from "@/components/user/map-result-card";
import { HorizontalSwiper } from "@/components/user/horizontal-swiper";
import { ChaletDetailsBody } from "@/components/chalet/chalet-details-body";
import { LoginPromptModal } from "@/components/user/login-prompt-modal";
import { PrimaryButton } from "@/components/user/primary-button";
import { SecondaryButton } from "@/components/user/secondary-button";
import { Colors, normalize, Shadows } from "@/constants/theme";
import { logEvent } from "@/services/analytics";
import { ANALYTICS_EVENTS } from "@/constants/analytics-events";
import { RootState } from "@/store";
import {
  useGetChaletReviewsQuery,
  useGetCustomerChaletDetailsQuery,
  useGetFavoriteIdsQuery,
  useGetSimilarChaletsQuery,
  useToggleFavoriteMutation,
} from "@/store/api/customerApiSlice";
import BottomSheet, {
  BottomSheetBackdrop,
  BottomSheetFlatList,
  BottomSheetFooter,
  BottomSheetModal,
  BottomSheetScrollView,
  BottomSheetTextInput,
} from "@gorhom/bottom-sheet";
import { useTranslation } from "react-i18next";
import Animated, { useAnimatedStyle, useSharedValue } from "react-native-reanimated";

import { HostContactCard } from "@/components/user/host-contact-card";
import { useFormatTime } from "@/hooks/useFormatTime";
import Svg, { Path } from "react-native-svg";

import { getChaletCover, getImageSrc, getAvatarSrc } from "@/hooks/useImageSrc";
import { getStartingPrice } from "@/utils/format";
import { openDirections } from "@/utils/directions";
import { shareChalet } from "@/utils/share-chalet";
import * as Haptics from "expo-haptics";
import * as Location from "expo-location";
import { useLocalSearchParams, useRouter } from "expo-router";
import { StatusBar as ExpoStatusBar } from "expo-status-bar";
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator,
  Dimensions,
  Image,
  Keyboard,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { ltrScrollContent, ltrScroller, pickTranslation, useDirection, useRtlListOrder } from "@/i18n";
// Gesture-handler's FlatList, not React Native's: this carousel is nested in a
// gorhom bottom sheet, whose pan gesture swallows a plain nested scroller.
import { FlatList } from "react-native-gesture-handler";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useDispatch, useSelector } from "react-redux";

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get("window");
// StyleSheet is built once, outside the component, so the safe-area value the
// floating preview needs is read from the initial window metrics.
const insetsBottom = 16;
const MAPBOX_ACCESS_TOKEN = process.env.EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN;

import { useGetChaletsMapQuery } from "@/store/api/apiSlice";
import { setFilters, clearFilters } from "@/store/filterSlice";

const SHAPES = {
  blue: "M29.4165 59.9929C32.7707 60.1573 33.8516 57.4154 36.6494 56.5727C39.068 55.844 42.1373 57.9136 44.602 56.1435C46.9761 54.4385 47.1003 51.1778 49.39 49.5262C50.4402 48.7686 52.2285 48.273 53.3904 47.6556C57.9159 45.2507 55.39 40.9854 56.6649 37.1198C57.1904 35.527 59.1812 33.5316 59.751 31.5682C61.0163 27.2086 57.083 25.3948 56.3847 21.7944C55.9755 19.6849 56.7103 16.6837 55.7598 14.6214C54.353 11.5687 50.787 11.9068 48.8393 9.92411C46.9162 7.96647 46.7071 4.83632 44.0101 3.40727C41.8302 2.25218 38.8321 3.99511 36.9305 3.46716C34.6099 2.82303 33.5786 0.936956 30.7928 0.00846604C26.7125 -0.17205 26.2613 2.58433 22.9082 3.49519C20.8505 4.05394 17.7655 1.94318 15.3255 3.77446C12.937 5.5671 12.9572 8.61484 10.6792 10.3017C9.69816 11.028 7.80148 11.597 6.71476 12.167C2.02929 14.6248 4.47819 18.6917 3.31327 22.6894C2.84735 24.2881 0.782415 26.4167 0.259212 28.2376C-0.909281 32.3028 2.18416 34.1827 3.35303 37.3834C4.22685 39.776 3.04536 42.7163 4.19953 45.2418C5.67644 48.4732 9.28102 47.9739 11.2678 50.1348C13.0367 52.0591 13.2797 55.0582 15.8605 56.4423C18.0647 57.6243 21.3307 55.8827 23.1837 56.5279C25.7251 57.4128 26.4182 58.9797 29.4165 59.9929Z",
};

const FEATURE_ICON_MAP: Record<string, any> = {
  bbq: SolarFireBold,
  heater: SolarWindBold,
  "toilet-western": SolarWaterBold,
  wifi: SolarWifiBold,
  fridge: SolarHome2Bold,
  tv: SolarWidgetBold,
  kitchen: SolarHome2Bold,
  bathroom: SolarWaterBold,
  entertainment: SolarWidgetBold,
  services: SolarSettingsBold,
  default: SolarWidgetBold,
};

const CARD_COLORS = ["#035DF9", "#15AB64", "#F64300"];

// Service area (Iraq) bounds + a default center. The device GPS on a simulator
// reports San Francisco, and a real user may be outside the country; in those
// cases we must NOT center the map there. Only follow the user's location when
// it falls inside Iraq, otherwise fall back to this center.
const IRAQ_BOUNDS = { minLng: 38.7, maxLng: 48.8, minLat: 29.0, maxLat: 37.4 };
const DEFAULT_CENTER: [number, number] = [44.3661, 33.3152]; // [lng, lat] Baghdad

// Opening zoom: centred on the user but wide enough to cover their governorate,
// so the first thing on screen is the chalets around them rather than an empty
// street. (~80 km across at Iraqi latitudes; z14 was roughly two blocks.)
const GOVERNORATE_ZOOM = 9;
const isInServiceArea = (lng?: number, lat?: number) =>
  typeof lng === "number" &&
  typeof lat === "number" &&
  lng >= IRAQ_BOUNDS.minLng &&
  lng <= IRAQ_BOUNDS.maxLng &&
  lat >= IRAQ_BOUNDS.minLat &&
  lat <= IRAQ_BOUNDS.maxLat;

function SectionHeader({ title, isRTL }: { title: string; isRTL: boolean }) {
  const { textAlign } = useDirection();
  return (
    <View
      style={{
        height: 60,
        justifyContent: "center",
        marginBottom: 10,
        marginTop: 15,
        alignItems: "flex-start",
      }}
    >
      <ThemedText
        style={{
          fontSize: 14,
          fontFamily: "IBMPlexSansArabic-Medium",
          color: "#111827",
          textAlign,
        }}
      >
        {title}
      </ThemedText>
    </View>
  );
}

// ── Active Filter Banner ──────────────────────────────────────────────────────
function ActiveFilterBanner({
  filter,
  isRTL,
  onClear,
}: {
  filter: any;
  isRTL: boolean;
  onClear: () => void;
}) {
  const filterItems = useMemo(() => {
    const items = [];
    if (filter.cityName) {
      items.push({
        id: "city",
        text: filter.cityName,
        icon: <SolarMapPointBold size={14} color={Colors.primary} />,
      });
    }
    if (filter.regionName) {
      items.push({
        id: "region",
        text: filter.regionName,
        icon: <SolarMapPointBold size={14} color={Colors.primary} />,
      });
    }
    if (filter.checkIn) {
      const dateText = new Date(filter.checkIn).toLocaleDateString(
        isRTL ? "ar" : "en",
        { month: "short", day: "numeric" },
      );
      items.push({
        id: "date",
        text: dateText,
        icon: (
          <SolarCalendarMinimalisticBold size={14} color={Colors.primary} />
        ),
      });
    }
    if (filter.period) {
      const periodMap: Record<string, string> = {
        morning: isRTL ? "صباحي" : "Morning",
        evening: isRTL ? "مسائي" : "Evening",
        overnight: isRTL ? "مبيت" : "Overnight",
      };
      items.push({
        id: "period",
        text: periodMap[filter.period] || filter.period,
        icon: <SolarClockCircleBold size={14} color={Colors.primary} />,
      });
    }
    if (filter.maxGuests) {
      items.push({
        id: "guests",
        text: `${filter.maxGuests} ${isRTL ? "ضيف" : "guests"}`,
        icon: <SolarUsersGroupBold size={14} color={Colors.primary} />,
      });
    }
    return items;
  }, [filter, isRTL]);

  const orderedFilterItems = useRtlListOrder(filterItems);

  if (filterItems.length === 0) return null;

  return (
    <View style={filterBannerStyles.container}>
      <View style={[filterBannerStyles.content, { flexDirection: 'row' }]}>
        {/* ltrScroller AND ltrScrollContent — see the recipe in i18n/direction.ts:
            contentContainerStyle alone leaves the content at negative x inside a
            still-rtl host, which makes the chip strip unscrollable in Arabic. */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={ltrScroller}
          contentContainerStyle={[
            filterBannerStyles.scrollContent,
            { flexDirection: 'row' },
            ltrScrollContent,
          ]}
        >
          {orderedFilterItems.map((item) => (
            <View
              key={item.id}
              style={[
                filterBannerStyles.pill,
                { flexDirection: 'row', direction: isRTL ? "rtl" : "ltr" },
              ]}
            >
              {item.icon}
              <ThemedText style={filterBannerStyles.pillText}>
                {item.text}
              </ThemedText>
            </View>
          ))}
        </ScrollView>

        <TouchableOpacity style={filterBannerStyles.clearBtn} onPress={onClear}>
          <SolarCloseBold size={16} color={Colors.primary} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

export default function ExploreScreen() {
  const { isAuthenticated, user, userType } = useSelector(
    (state: RootState) => state.auth,
  );
  const { isRTL, direction, textAlign, inputTextAlign } = useDirection();
  const router = useRouter();
  const { id, showMyLocation } = useLocalSearchParams();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  // Map State
  const [zoom, setZoom] = useState(6);
  // Default to Basra (the app's primary region); GPS refines to the user's
  // exact location once location permission resolves.
  const [cameraPosition, setCameraPosition] = useState<[number, number]>([
    47.82, 30.51,
  ]);

  // Filtering State
  const [search, setSearch] = useState("");
  // The rectangle the map is currently showing — drives the results sheet.
  const [visibleBounds, setVisibleBounds] = useState<{
    ne: [number, number];
    sw: [number, number];
  } | null>(null);
  const [maxAdults, setMaxAdults] = useState<string>("");
  const [minPrice, setMinPrice] = useState<string>("");
  const [maxPrice, setMaxPrice] = useState<string>("");
  const [activeFilter, setActiveFilter] = useState("all");
  const [showFilters, setShowFilters] = useState(false);
  const [showLoginPrompt, setShowLoginPrompt] = useState(false);

  // Bottom Sheet Ref for Filters
  const filterSheetRef = useRef<BottomSheetModal>(null);
  const dispatch = useDispatch();

  // Global Filters from Redux
  const activeFilters = useSelector(
    (state: RootState) => (state as any).filter,
  );

  // API Data
  const { data: chaletsResponse, isLoading: isChaletsLoading, isFetching: isChaletsFetching } =
    useGetChaletsMapQuery({
      limit: zoom >= 14 ? 300 : zoom >= 10 ? 150 : zoom >= 6 ? 80 : 40,
      search: search || activeFilters?.search || undefined,
      capacity: maxAdults
        ? parseInt(maxAdults)
        : activeFilters?.maxGuests || undefined,
      minPrice: minPrice ? parseInt(minPrice) : undefined,
      maxPrice: maxPrice ? parseInt(maxPrice) : undefined,
      cityId: activeFilters?.cityId || undefined,
      regionId: activeFilters?.regionId || undefined,
      zoom: Math.round(zoom),
    });

  // Stable reference for the raw list: the `|| []` fallback would otherwise
  // create a new array literal every render, breaking the MOCK_CHALETS memo.
  const chaletsRaw = useMemo(
    () => chaletsResponse?.data || [],
    [chaletsResponse?.data],
  );

  const [selectedChalet, setSelectedChalet] = useState<any>(null);
  const browsingRegionRef = useRef<{ center: [number, number]; zoom: number }>({
    center: [47.82, 30.51],
    zoom: 6,
  });
  const [currentMapRegion, setCurrentMapRegion] = useState({
    center: [47.82, 30.51] as [number, number],
    zoom: 6,
  });
  // Moved FILTER_OPTIONS inside component to use translations
  const FILTER_OPTIONS = useMemo(
    () => [
      {
        id: "all",
        label: t("home.categories.all"),
        icon: (isActive: boolean) => (
          <SolarWidgetBold
            size={18}
            color={isActive ? "white" : Colors.primary}
          />
        ),
        activeColor: Colors.primary,
      },
      {
        id: "pool",
        label: t("home.categories.pool"),
        icon: (isActive: boolean) => (
          <SolarWaterBold
            size={18}
            color={isActive ? "white" : Colors.secondary}
          />
        ),
        activeColor: Colors.secondary,
      },
      {
        id: "bbq",
        label: t("home.categories.bbq"),
        icon: (isActive: boolean) => (
          <SolarFireBold size={18} color={isActive ? "white" : Colors.accent} />
        ),
        activeColor: Colors.accent,
      },
      {
        id: "garden",
        label: t("home.categories.garden"),
        icon: (isActive: boolean) => (
          <SolarTreeBold
            size={18}
            color={isActive ? "white" : Colors.secondary}
          />
        ),
        activeColor: Colors.secondary,
      },
    ],
    [t],
  );
  // Chip strip is LTR-forced; reverse so it still reads right-to-left in Arabic.
  const orderedFilterOptions = useRtlListOrder(FILTER_OPTIONS);

  const [preSelectionRegion, setPreSelectionRegion] = useState<{
    center: [number, number];
    zoom: number;
  } | null>(null);
  const showMapToolsRef = useRef(false);

  const MOCK_CHALETS = useMemo(() => {
    return chaletsRaw
      .filter((item: any) => {
        const lng = Number(item.longitude);
        const lat = Number(item.latitude);
        return lng && lat && lng !== 0 && lat !== 0;
      })
      .map((item: any) => {
        const mainImage =
          getChaletCover(item.images);

        return {
          id: item.id,
          title: item.name,
          location: item.address,
          city: item.city,
          price: getStartingPrice(item),
          // Carried through so the card can show the discount badge; the API
          // leaves it undefined when no campaign is running.
          discount: item.discount,
          rating: item.rating || 0,
          color: Colors.primary,
          image: getImageSrc(mainImage?.url),
          allImages: (item.images || []).map((img: any) =>
            getImageSrc(img.url),
          ),
          coordinates: [Number(item.longitude), Number(item.latitude)] as [
            number,
            number,
          ],
          description: isRTL ? item.description?.ar : item.description?.en,
          area: item.area,
          maxAdults: item.maxAdults,
          maxChildren: item.maxChildren,
          bedrooms: item.bedrooms,
          bathrooms: item.bathrooms,
        };
      });
  }, [chaletsRaw, isRTL]);

  // Chalets inside the rectangle the map is showing, in the same order the
  // markers are drawn. Recomputed only when the camera settles (the map reports
  // on idle, not on every frame), so panning stays smooth.
  const chaletsInView = useMemo(() => {
    const term = search.trim().toLowerCase();

    return MOCK_CHALETS.filter((c: any) => {
      const [lng, lat] = c.coordinates || [];
      if (!Number.isFinite(lng) || !Number.isFinite(lat)) return false;

      if (visibleBounds) {
        const { ne, sw } = visibleBounds;
        const withinLng = lng >= Math.min(sw[0], ne[0]) && lng <= Math.max(sw[0], ne[0]);
        const withinLat = lat >= Math.min(sw[1], ne[1]) && lat <= Math.max(sw[1], ne[1]);
        if (!withinLng || !withinLat) return false;
      }

      if (!term) return true;
      const title =
        typeof c.title === "object" ? `${c.title?.ar ?? ""} ${c.title?.en ?? ""}` : String(c.title ?? "");
      return `${title} ${c.location ?? ""}`.toLowerCase().includes(term);
    });
  }, [MOCK_CHALETS, visibleBounds, search]);

  const handleCameraChanged = useCallback(
    (
      center: [number, number],
      zoomLevel: number,
      bounds?: { ne: [number, number]; sw: [number, number] },
    ) => {
      // Commit the viewport only once the camera stops changing. On open the
      // map flies from its default position to the user's area and reports
      // every step of the way — without this the results list churned through
      // each intermediate region before landing.
      if (bounds) {
        if (boundsTimerRef.current) clearTimeout(boundsTimerRef.current);
        boundsTimerRef.current = setTimeout(
          () => setVisibleBounds(bounds),
          400,
        );
      }

      // Browsing the map means the sheet is in the way — drop it to the bar.
      if (mapSettledOnceRef.current) {
        resultsSheetRef.current?.snapToIndex(0);
      } else {
        mapSettledOnceRef.current = true;
      }

      setCurrentMapRegion({ center, zoom: zoomLevel });
      setZoom(zoomLevel);
      setCameraPosition(center);
      if (!selectedChalet) {
        browsingRegionRef.current = { center, zoom: zoomLevel };
      }
    },
    [selectedChalet],
  );

  // Recenter the map on the user's exact current location on demand.
  const handleLocateMe = useCallback(async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") return;
      const loc = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });
      setLocation(loc);
      setSelectedChalet(null);
      if (isInServiceArea(loc.coords.longitude, loc.coords.latitude)) {
        setCameraPosition([loc.coords.longitude, loc.coords.latitude]);
        setZoom(15);
      } else {
        // Outside the service area (e.g. simulator → San Francisco): show Iraq.
        setCameraPosition(DEFAULT_CENTER);
        setZoom(11);
      }
    } catch {
      // Keep the current camera if the location can't be resolved.
    }
  }, []);

  // Navigation & Routing State
  const [route, setRoute] = useState<any>(null);
  const [routeInfo, setRouteInfo] = useState<any>(null);
  const [isNavigating, setIsNavigating] = useState(false);
  const [showMapTools, setShowMapTools] = useState(false);

  const toggleMapTools = (val: boolean) => {
    setShowMapTools(val);
    showMapToolsRef.current = val;
  };

  const [location, setLocation] = useState<Location.LocationObject | null>(
    null,
  );

  const bottomSheetRef = useRef<BottomSheetModal>(null);
  // Always-on results sheet under the map. A plain (non-modal) sheet so it can
  // sit behind the chalet detail modal instead of fighting it for the stack.
  const resultsSheetRef = useRef<BottomSheet>(null);
  // Collapsed shows the handle and the count line — nothing else. The header is
  // measured rather than guessed: a hardcoded height (or a percentage) left a
  // sliver of the first card peeking out, which is exactly what collapsing is
  // supposed to hide.
  const [resultsHeaderHeight, setResultsHeaderHeight] = useState(46);
  // Height of the search/back overlay, so the sheet knows where to stop.
  const [topOverlayHeight, setTopOverlayHeight] = useState(140);
  const resultsIndexRef = useRef(1);
  // Drives whether the list is rendered at all — see the sheet below.
  const [resultsIndex, setResultsIndex] = useState(1);
  // Whether the chalet detail sheet is on screen. Tracked separately from
  // `selectedChalet`, which is deliberately kept after dismissal so an active
  // route survives — gating the results sheet on it meant it never came back.
  const [isDetailSheetOpen, setIsDetailSheetOpen] = useState(false);
  const resultsSnapPoints = useMemo(
    // Header + gorhom's handle, and nothing for the safe area: the sheet
    // already sits above it, so adding insets.bottom here counted that strip
    // twice and left the collapsed bar sitting too high.
    // Top stop is measured from the header rather than a flat 90%: the search
    // field and back button have to stay reachable, and a percentage covered
    // them on taller screens.
    () => [
      resultsHeaderHeight + 26,
      "50%",
      Math.max(SCREEN_HEIGHT - topOverlayHeight - 8, SCREEN_HEIGHT * 0.5),
    ],
    [resultsHeaderHeight, topOverlayHeight],
  );
  // The sheet keeps whatever height it resolved when it snapped, so a header
  // measured after that leaves it sitting too high (a sliver of the first card
  // stays visible). Re-snap when the measurement lands and we are collapsed.
  useEffect(() => {
    if (resultsIndexRef.current === 0) {
      resultsSheetRef.current?.snapToIndex(0);
    }
  }, [resultsHeaderHeight]);

  // The map reports once on mount; collapsing on that would undo the 50% the
  // sheet is supposed to open at, so only user-driven movement counts.
  const mapSettledOnceRef = useRef(false);
  const boundsTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (boundsTimerRef.current) clearTimeout(boundsTimerRef.current);
    },
    [],
  );
  // Opens straight at 90% of the screen: tapping a marker is a request to read
  // the chalet, and the old 55% peek meant an extra drag before anything useful
  // was visible.
  const snapPoints = useMemo(() => ["90%"], []);

  // Live top edge of the details sheet. The locate button docks just above the
  // tab bar at rest and rides the sheet up as it opens, so it never ends up
  // buried under it.
  const sheetTop = useSharedValue(SCREEN_HEIGHT);
  // Stable id of the chalet matching the route param. The previous effect keyed
  // off `MOCK_CHALETS.length`, which changes whenever the memo is rebuilt and so
  // re-ran the auto-selection on every list update. Deriving a stable matched id
  // lets the effect run only when the target chalet first becomes available.
  const autoSelectChaletId = useMemo(
    () =>
      id
        ? MOCK_CHALETS.find((c: (typeof MOCK_CHALETS)[number]) => c.id === id)
            ?.id
        : undefined,
    [id, MOCK_CHALETS],
  );

  // Handle auto-selection if ID is passed in params
  useEffect(() => {
    if (!autoSelectChaletId) return;
    const chalet = MOCK_CHALETS.find(
      (c: (typeof MOCK_CHALETS)[number]) => c.id === autoSelectChaletId,
    );
    if (chalet) {
      // Use a small delay to ensure everything is ready
      const timer = setTimeout(() => {
        handleSelectChalet(chalet);
      }, 500);
      return () => clearTimeout(timer);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoSelectChaletId]);

  // Center map on user location when showMyLocation param is passed
  useEffect(() => {
    if (!showMyLocation) return;
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") return;
      const loc = await Location.getCurrentPositionAsync({});
      setLocation(loc);
      if (isInServiceArea(loc.coords.longitude, loc.coords.latitude)) {
        setCameraPosition([loc.coords.longitude, loc.coords.latitude]);
        setZoom(14);
      }
    })();
  }, [showMyLocation]);

  useEffect(() => {
    let subscription: any = null;
    (async () => {
      let { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") return;

      // Seed from the cached fix first: getCurrentPositionAsync can take
      // seconds, and until it answers the map sits on the default centre and
      // then flies across the country in full view of the user.
      const lastKnown = await Location.getLastKnownPositionAsync();
      if (
        lastKnown &&
        isInServiceArea(lastKnown.coords.longitude, lastKnown.coords.latitude)
      ) {
        setCameraPosition([
          lastKnown.coords.longitude,
          lastKnown.coords.latitude,
        ]);
        setZoom(GOVERNORATE_ZOOM);
      }

      let loc = await Location.getCurrentPositionAsync({});
      setLocation(loc);

      // Center on the user only if they're inside the service area; otherwise
      // keep the default Iraq center (avoids the simulator's San Francisco).
      if (isInServiceArea(loc.coords.longitude, loc.coords.latitude)) {
        setCameraPosition([loc.coords.longitude, loc.coords.latitude]);
        setZoom(GOVERNORATE_ZOOM);
      }

      subscription = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.High,
          distanceInterval: 5,
        },
        (newLoc) => {
          setLocation(newLoc);
        },
      );
    })();

    return () => {
      if (subscription) subscription.remove();
    };
  }, []);

  const { formatShiftTime } = useFormatTime();
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  // The active photo is read from what is on screen, never from contentOffset.x:
  // native RTL reverses that offset, so the arithmetic lit the mirrored dot.
  // Both props must be stable refs or VirtualizedList throws on a changed
  // `onViewableItemsChanged`.
  const carouselViewabilityConfig = useRef({
    itemVisiblePercentThreshold: 55,
  }).current;
  const onCarouselItemsChanged = useRef(
    (info: { viewableItems: Array<{ index: number | null }> }) => {
      const first = info.viewableItems[0];
      if (first && typeof first.index === "number") {
        setActiveImageIndex(first.index);
      }
    },
  ).current;

  // Fetch full details when a chalet is selected
  const { data: chaletFullDetails, isLoading: isDetailsLoading } =
    useGetCustomerChaletDetailsQuery(selectedChalet?.id, {
      skip: !selectedChalet?.id,
    });

  const { data: reviewsResponse } = useGetChaletReviewsQuery(
    { chaletId: selectedChalet?.id, page: 1, limit: 5 },
    {
      skip: !selectedChalet?.id,
    },
  );

  const { data: similarResponse } = useGetSimilarChaletsQuery(
    selectedChalet?.id,
    {
      skip: !selectedChalet?.id,
    },
  );

  const { data: favoriteIds = [], refetch: refetchFavorites } =
    useGetFavoriteIdsQuery(undefined, {
      skip: !isAuthenticated,
    });

  const [toggleFavorite] = useToggleFavoriteMutation();

  const handleToggleFavorite = async (chaletId: string) => {
    // Favorites live on the account, so a guest is asked to sign in first —
    // the same as on the chalet page.
    if (!isAuthenticated || userType === "guest") {
      setShowLoginPrompt(true);
      return;
    }
    try {
      await toggleFavorite(chaletId).unwrap();
      refetchFavorites();
    } catch (error) {
      console.error("Failed to toggle favorite:", error);
    }
  };

  const chaletDetails = chaletFullDetails || ({} as any);
  const reviews = reviewsResponse?.data || [];
  const chaletRating =
    chaletDetails.averageRating || selectedChalet?.rating || 0;

  // Memoized similar-chalets data for HorizontalSwiper to avoid expensive
  // re-transformation on every render.
  const swiperData = useMemo(
    () =>
      (similarResponse || []).map((item: any, index: number) => ({
        id: item.id,
        title: pickTranslation(item, isRTL),
        location: pickTranslation(item.city, isRTL),
        price: getStartingPrice(item),
        // Carried through so the card can show the discount badge; the API
        // leaves it undefined when no campaign is running.
        discount: item.discount,
        rating: item.rating || 0,
        image: getImageSrc(getChaletCover(item.images)?.url),
        color: CARD_COLORS[index % CARD_COLORS.length],
      })),
    [similarResponse, isRTL],
  );

  const handleSwiperCardPress = useCallback(
    (cardId: string) => {
      logEvent(ANALYTICS_EVENTS.SELECT_ITEM, {
        item_list_id: "explore",
        items: [{ item_id: String(cardId) }],
      });
      router.push(`/chalet-details/${cardId}`);
    },
    [router],
  );

  // Memoized review data with pre-computed image sources, transformed once
  // instead of on every render.
  const reviewData = useMemo(
    () =>
      (reviews || []).map((reviewItem: any, i: number) => {
        const customer = reviewItem?.customer;
        return {
          key: reviewItem.id || i,
          reviewerName:
            customer?.name || (isRTL ? "مستخدم سُنونو" : "Sununo User"),
          reviewComment: reviewItem?.comment || "",
          reviewRating: reviewItem?.rating || 0,
          reviewDate: reviewItem?.createdAt
            ? new Date(reviewItem.createdAt).toLocaleDateString()
            : "",
          avatarSource: getAvatarSrc(customer?.image),
        };
      }),
    [reviews, isRTL],
  );

  // Memoized static map image URL for the selected chalet location.
  const mapImageUri = useMemo(
    () =>
      `https://api.mapbox.com/styles/v1/mapbox/streets-v11/static/pin-s+${Colors.primary.replace("#", "")}(${chaletDetails.longitude || 44.3661},${chaletDetails.latitude || 33.3152})/${chaletDetails.longitude || 44.3661},${chaletDetails.latitude || 33.3152},14/600x300?access_token=${MAPBOX_ACCESS_TOKEN}`,
    [chaletDetails.longitude, chaletDetails.latitude],
  );

  // Lowest active shift price for the drawer footer (matches the cards / page).
  const drawerStartingPrice = useMemo(() => {
    const shifts = chaletDetails?.shifts || [];
    const prices = shifts
      .flatMap((s: any) => (s.pricing || []).map((p: any) => Number(p.price)))
      .filter((p: number) => p > 1);
    if (prices.length > 0) return Math.min(...prices).toLocaleString();
    const fallback = Number(
      String(selectedChalet?.price ?? "0").replace(/,/g, ""),
    );
    return fallback > 0 ? fallback.toLocaleString() : "0";
  }, [chaletDetails, selectedChalet]);

  const renderFooter = useCallback(
    (props: any) => {
      if (!selectedChalet) return null;
      return (
        <BottomSheetFooter {...props} bottomInset={0}>
          <View
            style={[
              styles.stickyFooterMain,
              { paddingBottom: insets.bottom + 20 },
            ]}
          >
            <View
              style={[
                styles.footerContent,
                {
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                },
              ]}
            >
              <View>
                <ThemedText
                  style={{
                    fontSize: normalize.font(8),
                    color: "#6B7280",
                    fontFamily: "IBMPlexSansArabic-Medium",
                    textAlign,
                  }}
                >
                  {isRTL ? "يبدأ من" : "Starts from"}
                </ThemedText>
                <ThemedText style={[styles.footerPrice, { textAlign, marginTop: 2 }]}>
                  {isRTL ? "" : "IQD "}
                  {drawerStartingPrice}
                  {isRTL ? " د.ع" : ""}
                </ThemedText>
              </View>

              <PrimaryButton
                label={isRTL ? "احجز الان" : "Book Now"}
                onPress={() => {
                  if (userType === "guest") {
                    setShowLoginPrompt(true);
                    return;
                  }
                  bottomSheetRef.current?.dismiss();
                  router.push(
                    `/(customer)/booking/complete?id=${selectedChalet.id}`,
                  );
                }}
                style={{ width: normalize.width(150) }}
              />
            </View>
          </View>
        </BottomSheetFooter>
      );
    },
    [selectedChalet, isRTL, insets.bottom, textAlign, userType, router, drawerStartingPrice],
  );

  const handleSelectChalet = (chalet: any) => {
    Keyboard.dismiss();
    // A floating preview, not the full sheet: the guest asked to see which
    // chalet this pin is, and the whole page is one tap away from the card.
    resultsSheetRef.current?.close();
    setActiveImageIndex(0); // Reset index
    // Save previous camera state if not already in selection mode
    if (!selectedChalet) {
      setPreSelectionRegion({
        center: currentMapRegion.center,
        zoom: currentMapRegion.zoom,
      });
    }

    setSelectedChalet(chalet);

    // Zoom in on chalet
    setZoom(15);
    setCameraPosition(chalet.coordinates);

    // (the old detail sheet is no longer presented from the map)
  };

  const handleDismissSheet = () => {
    setIsDetailSheetOpen(false);
    resultsSheetRef.current?.snapToIndex(0);
    // If not navigating, restore pre-selection zoom
    if (!showMapToolsRef.current && preSelectionRegion) {
      setZoom(preSelectionRegion.zoom);
      setCameraPosition(preSelectionRegion.center);
      setPreSelectionRegion(null);
    }
    // We don't nullify selectedChalet here to keep route active if navigating
  };

  const getRoute = async () => {
    if (!location || !selectedChalet) return;

    try {
      const url = `https://api.mapbox.com/directions/v5/mapbox/driving/${location.coords.longitude},${location.coords.latitude};${selectedChalet.coordinates[0]},${selectedChalet.coordinates[1]}?alternatives=false&geometries=geojson&overview=full&steps=true&access_token=${MAPBOX_ACCESS_TOKEN}`;
      const response = await fetch(url);
      const data = await response.json();

      if (data.routes && data.routes.length > 0) {
        setRoute(data.routes[0].geometry);
        setRouteInfo({
          distance: (data.routes[0].distance / 1000).toFixed(1),
          duration: Math.round(data.routes[0].duration / 60),
        });
      }
    } catch (e) {
      console.error("Routing error:", e);
    }
  };

  const renderBackdrop = useCallback(
    (props: any) => (
      <BottomSheetBackdrop
        {...props}
        disappearsOnIndex={-1}
        appearsOnIndex={0}
        opacity={0.3}
      />
    ),
    [],
  );

  const handleFilterPress = () => {
    filterSheetRef.current?.present();
  };

  const handleApplyFilters = () => {
    dispatch(setFilters({
      search: search || null,
      maxGuests: maxAdults ? parseInt(maxAdults) : null,
    }));
    filterSheetRef.current?.dismiss();
  };

  const handleResetFilters = () => {
    setSearch("");
    setMaxAdults("");
    setMinPrice("");
    setMaxPrice("");
    dispatch(clearFilters());
    filterSheetRef.current?.dismiss();
  };

  const hasActiveFilters = search || maxAdults || minPrice || maxPrice;

  return (
    <View style={styles.container}>
      <ExpoStatusBar style="dark" />

      {isChaletsLoading && !chaletsRaw.length && (
        <View style={styles.loaderOverlay}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      )}

      {/* Non-blocking pill: shows that a filter is being applied while the
          map keeps existing markers (refetch, not first load). */}
      {isChaletsFetching && chaletsRaw.length > 0 && (
        <View
          pointerEvents="none"
          style={[styles.filterLoadingPill, { top: insets.top + normalize.height(70) }]}
        >
          <ActivityIndicator size="small" color={Colors.primary} />
          <ThemedText style={styles.filterLoadingText}>
            {t("home.applyingFilter")}
          </ThemedText>
        </View>
      )}

      <View
        style={StyleSheet.absoluteFill}
        // Touching the map means the user wants to browse it, so the results
        // sheet gets out of the way immediately — waiting for the camera to
        // settle felt (and often was) like nothing happened.
        onTouchStart={() => resultsSheetRef.current?.snapToIndex(0)}
      >
        <AppMap
          markers={MOCK_CHALETS}
          onSelectMarker={handleSelectChalet}
          onPress={() => Keyboard.dismiss()}
          selectedChalet={selectedChalet}
          route={route}
          isNavigating={isNavigating}
          zoomLevel={zoom}
          centerCoordinate={cameraPosition}
          onCameraChanged={handleCameraChanged}
        />
      </View>

      {/* Conditional Interface Elements */}
      <View
        style={[
          styles.topOverlay,
          { paddingTop: insets.top + normalize.height(10) },
        ]}
        onLayout={(e) => setTopOverlayHeight(e.nativeEvent.layout.height)}
      >
        <View style={styles.searchBarContainer}>
          {/* Always shown: the tab bar is hidden on this screen, so this is the
              only way out. Falls back to home when the map was opened straight
              from the tab bar and there is no history to pop. */}
          <CircleBackButton
            onPress={() =>
              router.canGoBack()
                ? router.back()
                : router.replace("/(tabs)/(customer)")
            }
            style={styles.mapBackBtn}
          />
          <View style={styles.searchInputWrapper}>
            <SolarMagnifierBold size={20} color={Colors.text.muted} />
            <TextInput
              style={[
                styles.searchInput,
                { textAlign: inputTextAlign },
              ]}
              placeholder={
                isRTL
                  ? "ابحث عن شاليه باسمه أو مكانه..."
                  : "Search by name or location..."
              }
              value={search}
              onChangeText={setSearch}
              placeholderTextColor="#9CA3AF"
            />
            {search.length > 0 && (
              <TouchableOpacity onPress={() => setSearch("")}>
                <SolarCloseCircleBold size={20} color="#9CA3AF" />
              </TouchableOpacity>
            )}
          </View>

          {/* Recenter on the user. It lives in the header rather than floating
              over the map, where it had to dodge the results sheet. */}
          {!isNavigating && (
            <TouchableOpacity
              style={styles.locateHeaderBtn}
              onPress={handleLocateMe}
              activeOpacity={0.85}
              accessibilityRole="button"
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <SolarMapPointWaveBoldDuotone size={18} color={Colors.primary} />
            </TouchableOpacity>
          )}
        </View>

        {/* Active Filter Indicator */}
        {activeFilters?.isActive && (
          <ActiveFilterBanner
            filter={activeFilters}
            isRTL={isRTL}
            onClear={() => {
              dispatch(clearFilters());
            }}
          />
        )}

        {/* Removed CategoryTabs from here as requested to be moved to filter sheet */}
      </View>

      {/* Vertical Navigation Actions - Fixed on the right */}
      {showMapTools && (
        <View style={styles.rightNavActions}>
          <TouchableOpacity
            style={[styles.navCircleFab, { backgroundColor: Colors.primary }]}
            onPress={() => setIsNavigating(!isNavigating)}
          >
            <SolarMapBoldDuotone size={26} color="white" />
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.navCircleFab,
              {
                backgroundColor: "#FEE2E2",
                borderColor: "#EF4444",
                borderWidth: 1,
              },
            ]}
            onPress={() => {
              setRoute(null);
              setRouteInfo(null);
              setIsNavigating(false);
              toggleMapTools(false);
              setSelectedChalet(null);

              if (preSelectionRegion) {
                setZoom(preSelectionRegion.zoom);
                setCameraPosition(preSelectionRegion.center);
                setPreSelectionRegion(null);
              } else {
                setZoom(13);
              }
            }}
          >
            <SolarCloseBold size={24} color="#EF4444" />
          </TouchableOpacity>
        </View>
      )}

      <BottomSheetModal
        ref={bottomSheetRef}
        index={0}
        snapPoints={snapPoints}
        animatedPosition={sheetTop}
        // Must stay false: when true, the sheet measures its (variable) content
        // height and fights the explicit snapPoints, so on first open the content
        // renders mis-sized/out of order. Fixed snapPoints give a stable layout.
        enableDynamicSizing={false}
        backdropComponent={renderBackdrop}
        footerComponent={renderFooter}
        onDismiss={handleDismissSheet}
        enablePanDownToClose
        handleIndicatorStyle={{ backgroundColor: "#E5E7EB", width: 40 }}
        style={styles.bottomSheet}
      >
        <BottomSheetScrollView
          style={{ flex: 1 }}
          contentContainerStyle={styles.sheetScrollContent}
        >
          {selectedChalet && (
            <View style={styles.cardContainer}>
              {/* Image Carousel Swiper */}
              <View style={styles.imageCarouselContainer}>
                {/* Direction is left to native RTL — in Arabic the first
                    photo is the one on the RIGHT. No getItemLayout: hand-written
                    logical offsets would override the measured, mirrored ones. */}
                <FlatList
                  data={selectedChalet.allImages || [selectedChalet.image]}
                  keyExtractor={(_: any, index: number) => String(index)}
                  horizontal
                  pagingEnabled
                  showsHorizontalScrollIndicator={false}
                  onViewableItemsChanged={onCarouselItemsChanged}
                  viewabilityConfig={carouselViewabilityConfig}
                  onScrollToIndexFailed={() => {}}
                  renderItem={({ item }: { item: any }) => (
                    // Tapping a photo opens this chalet's full gallery, the
                    // same destination the chalet page uses.
                    <TouchableOpacity
                      activeOpacity={0.9}
                      onPress={() => {
                        // The sheet lives in a portal at the app root, so it
                        // would stay pinned over the gallery unless it is
                        // dismissed on the way out.
                        bottomSheetRef.current?.dismiss();
                        router.push({
                          pathname: "/(customer)/chalet-details/gallery",
                          params: { id: selectedChalet.id },
                        });
                      }}
                    >
                      <Image source={item} style={styles.carouselImage} />
                    </TouchableOpacity>
                  )}
                />

                {/* Favorite and share, the same pair the chalet page has */}
                <TouchableOpacity
                  style={styles.favoriteBtn}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                    handleToggleFavorite(selectedChalet.id);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={isRTL ? "المفضلة" : "Favorite"}
                >
                  {favoriteIds.includes(selectedChalet.id) ? (
                    <SolarHeartBold size={24} color="#EA2129" />
                  ) : (
                    <SolarHeartLinear size={24} color="#111827" />
                  )}
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.favoriteBtn, styles.shareBtn]}
                  onPress={() =>
                    shareChalet(
                      selectedChalet.id,
                      pickTranslation(chaletFullDetails ?? { name: selectedChalet.title }, isRTL),
                      isRTL,
                    )
                  }
                  accessibilityRole="button"
                  accessibilityLabel={isRTL ? "مشاركة الشاليه" : "Share chalet"}
                >
                  <SolarShareBold size={22} color="#111827" />
                </TouchableOpacity>

                {/* Pagination Dots */}
                <View style={styles.paginationDots}>
                  {(selectedChalet.allImages || [selectedChalet.image]).map(
                    (_: any, index: number) => (
                      <View
                        key={index}
                        style={[
                          styles.dot,
                          {
                            backgroundColor:
                              activeImageIndex === index
                                ? Colors.primary
                                : "rgba(255,255,255,0.5)",
                            width: activeImageIndex === index ? 10 : 8,
                            height: activeImageIndex === index ? 10 : 8,
                          },
                        ]}
                      />
                    ),
                  )}
                </View>
              </View>

              {/* Unified chalet detail body — shared with the single chalet page */}
              <View style={{ marginTop: 20 }}>
                  {isDetailsLoading || !chaletFullDetails ? (
                    <ActivityIndicator
                      size="small"
                      color={Colors.primary}
                      style={{ marginTop: 20 }}
                    />
                  ) : (
                    <>
                      <ChaletDetailsBody
                        chalet={chaletDetails}
                        showRouteButton
                        onRoutePress={() => {
                          if (selectedChalet?.coordinates) {
                            const lat = selectedChalet.coordinates[1];
                            const lng = selectedChalet.coordinates[0];
                            openDirections(lat, lng);
                          }
                        }}
                        onSeeAllFacilities={() =>
                          router.push(
                            `/chalet-details/facilities/${selectedChalet.id}`,
                          )
                        }
                        mapNode={
                          <Image
                            source={{ uri: mapImageUri }}
                            style={{ width: "100%", height: "100%" }}
                            resizeMode="cover"
                          />
                        }
                      />

                      {/* Reviews Section */}
                      <Animated.View
                      >
                        <SectionHeader
                          title={isRTL ? "التقييمات" : "Reviews"}
                          isRTL={isRTL}
                        />
                        {reviewData.length > 0 ? (
                          reviewData
                            .slice(0, 2)
                            .map((review: any) => {
                              const reviewerName = review.reviewerName;
                              const reviewComment = review.reviewComment;
                              const reviewRating = review.reviewRating;
                              const reviewDate = review.reviewDate;
                              return (
                                <View
                                  key={review.key}
                                  style={styles.revComplexCardFlat}
                                >
                                  <View
                                    style={[
                                      styles.revHeaderMerged,
                                      { flexDirection: "row" },
                                    ]}
                                  >
                                    {/* Avatar */}
                                    <View style={styles.avatarCircleMerged}>
                                      <Image
                                        source={review.avatarSource}
                                        style={styles.userAvatarImgMerged}
                                      />
                                    </View>

                                    {/* Name + Comment */}
                                    <View
                                      style={[
                                        styles.nameAndBodyMerged,
                                        {
                                          alignItems: "flex-start",
                                          marginHorizontal: 12,
                                        },
                                      ]}
                                    >
                                      <ThemedText
                                        style={[styles.reviewerNameMerged, { textAlign }]}
                                      >
                                        {reviewerName}
                                      </ThemedText>
                                      <ThemedText
                                        style={[
                                          styles.revMessageMerged,
                                          { textAlign },
                                        ]}
                                      >
                                        {reviewComment}
                                      </ThemedText>
                                    </View>

                                    {/* Rating */}
                                    <View
                                      style={[
                                        styles.revRatingCornerMerged,
                                        { flexDirection: "row" },
                                      ]}
                                    >
                                      <SolarStarBold size={14} color={Colors.primary} />
                                      <ThemedText style={styles.revRateNumMerged}>
                                        {reviewRating}
                                      </ThemedText>
                                    </View>
                                  </View>

                                  {/* Date */}
                                  {reviewDate ? (
                                    <View
                                      style={[styles.dateWrapperMerged, { alignItems: "flex-end" }]}
                                    >
                                      <ThemedText style={styles.revTimeTextMerged}>
                                        {reviewDate}
                                      </ThemedText>
                                    </View>
                                  ) : null}
                                </View>
                              );
                            })
                        ) : (
                          <ThemedText
                            style={{
                              textAlign: "center",
                              color: "#94A3B8",
                              marginTop: 10,
                            }}
                          >
                            {isRTL ? "لا توجد تقييمات بعد" : "No reviews yet"}
                          </ThemedText>
                        )}
                      </Animated.View>

                      {/* Similar Chalets Section */}
                      <Animated.View
                      >
                        <SectionHeader
                          title={
                            isRTL ? "قد يعجبك أيضاً" : "You might also like"
                          }
                          isRTL={isRTL}
                        />
                        <HorizontalSwiper
                          data={swiperData}
                          onPressCard={handleSwiperCardPress}
                          favoriteIds={favoriteIds}
                          onToggleFavorite={handleToggleFavorite}
                        />
                      </Animated.View>
                    </>
                  )}
                </View>
            </View>
          )}
        </BottomSheetScrollView>
      </BottomSheetModal>

      {/* Advanced Filter Sheet */}
      <BottomSheetModal
        ref={filterSheetRef}
        index={0}
        snapPoints={["65%"]}
        backdropComponent={renderBackdrop}
        enablePanDownToClose
        keyboardBehavior="extend"
        keyboardBlurBehavior="restore"
      >
        <BottomSheetScrollView
          contentContainerStyle={styles.filterModalContent}
        >
          <Text style={[styles.filterModalTitle, { textAlign }]}>
            {isRTL ? "فلترة النتائج" : "Filter Results"}
          </Text>

          {/* Categories Tab Section (Moved from Home page style) */}
          <View style={styles.filterSection}>
            <Text style={[styles.filterSectionLabel, { textAlign }]}>
              {isRTL ? "الأقسام" : "Categories"}
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={ltrScroller}
              contentContainerStyle={{
                paddingVertical: 10,
                gap: 10,
                ...ltrScrollContent,
              }}
            >
              {orderedFilterOptions.map((filter) => (
                <SecondaryButton
                  key={filter.id}
                  label={filter.label}
                  isActive={activeFilter === filter.id}
                  activeColor={filter.activeColor}
                  icon={filter.icon(activeFilter === filter.id)}
                  onPress={() => setActiveFilter(filter.id)}
                  style={{ direction }}
                />
              ))}
            </ScrollView>
          </View>

          <View style={styles.filterSection}>
            <Text style={[styles.filterSectionLabel, { textAlign }]}>
              {isRTL ? "عدد البالغين" : "Max Adults"}
            </Text>
            <BottomSheetTextInput
              style={[
                styles.modalInput,
                { textAlign: inputTextAlign },
              ]}
              placeholder={isRTL ? "مثلاً: 5" : "e.g. 5"}
              keyboardType="numeric"
              value={maxAdults}
              onChangeText={setMaxAdults}
            />
          </View>

          <View style={styles.filterSection}>
            <Text style={[styles.filterSectionLabel, { textAlign }]}>
              {isRTL ? "نطاق السعر (د.ع)" : "Price Range (IQD)"}
            </Text>
            <View style={[styles.priceRow, { flexDirection: 'row' }]}>
              <BottomSheetTextInput
                style={[
                  styles.modalInput,
                  { flex: 1, textAlign: inputTextAlign },
                ]}
                placeholder={isRTL ? "من" : "Min"}
                keyboardType="numeric"
                value={minPrice}
                onChangeText={setMinPrice}
              />
              <View style={styles.priceSpacer} />
              <BottomSheetTextInput
                style={[
                  styles.modalInput,
                  { flex: 1, textAlign: inputTextAlign },
                ]}
                placeholder={isRTL ? "إلى" : "Max"}
                keyboardType="numeric"
                value={maxPrice}
                onChangeText={setMaxPrice}
              />
            </View>
          </View>

          <View style={styles.modalActions}>
            <SecondaryButton
              label={isRTL ? "إعادة ضبط" : "Reset"}
              onPress={handleResetFilters}
              style={{ flex: 1 }}
              height={50}
            />
            <PrimaryButton
              label={isRTL ? "تطبيق الفلترة" : "Apply Filters"}
              onPress={handleApplyFilters}
              style={{ flex: 1 }}
              height={50}
            />
          </View>
        </BottomSheetScrollView>
      </BottomSheetModal>
      {/* Floating preview for the tapped pin. Tapping it opens the chalet
          page; the X puts the map back the way it was. */}
      {selectedChalet && (
        <View style={styles.mapPreviewWrap} pointerEvents="box-none">
          <MapResultCard
            chalet={selectedChalet}
            compact
            isFavorite={favoriteIds.includes(selectedChalet.id)}
            onToggleFavorite={() => handleToggleFavorite(selectedChalet.id)}
            onClose={() => setSelectedChalet(null)}
            onPress={() => router.push(`/chalet-details/${selectedChalet.id}`)}
          />
        </View>
      )}

      {/* Results for whatever the map is showing. Gone entirely while a pin
          preview is up — the two stacked on top of each other looked broken. */}
      {!selectedChalet && (
      <BottomSheet
          ref={resultsSheetRef}
          index={1}
          snapPoints={resultsSnapPoints}
          onChange={(i: number) => {
            resultsIndexRef.current = i;
            setResultsIndex(i);
          }}
          enableDynamicSizing={false}
          backgroundStyle={styles.resultsSheetBg}
          handleIndicatorStyle={styles.resultsSheetHandle}
        >
          {/* Collapsed, the header is the only thing on screen — so it doubles
              as the way back up. Dragging the handle still works; this just
              means a tap does too. */}
          <TouchableOpacity
            activeOpacity={resultsIndex === 0 ? 0.6 : 1}
            onPress={() => {
              // Straight to the top stop (just under the header) — a tap on the
              // bar means "show me the list", and stopping halfway just asks
              // for a second gesture.
              if (resultsIndex === 0) resultsSheetRef.current?.snapToIndex(2);
            }}
            style={styles.resultsHeader}
            onLayout={(e) =>
              setResultsHeaderHeight(e.nativeEvent.layout.height)
            }
          >
            <ThemedText style={styles.resultsTitle}>
              {chaletsInView.length > 0
                ? isRTL
                  ? `${chaletsInView.length} شاليه في هذه المنطقة`
                  : `${chaletsInView.length} chalets in this area`
                : isRTL
                  ? "لا توجد شاليهات هنا"
                  : "No chalets here"}
            </ThemedText>
          </TouchableOpacity>

          {resultsIndex > 0 && isChaletsLoading && !chaletsRaw.length ? (
            <View style={styles.resultsListContent}>
              <MapResultCardSkeleton />
              <MapResultCardSkeleton />
            </View>
          ) : null}

          {resultsIndex > 0 && !(isChaletsLoading && !chaletsRaw.length) && (
          <BottomSheetFlatList
            data={chaletsInView}
            keyExtractor={(item: any) => String(item.id)}
            contentContainerStyle={styles.resultsListContent}
            showsVerticalScrollIndicator={false}
            renderItem={({ item }: { item: any }) => (
              <View style={styles.resultsCardWrap}>
                <MapResultCard
                  chalet={item}
                  // Straight to the chalet page: the guest is already reading
                  // the list, so a floating preview of what they just tapped
                  // would only be a step backwards. (The map's pins still open
                  // the preview — there the card IS the answer to "which one
                  // is this pin".)
                  onPress={() => router.push(`/chalet-details/${item.id}`)}
                  isFavorite={favoriteIds.includes(item.id)}
                  onToggleFavorite={() => handleToggleFavorite(item.id)}
                />
              </View>
            )}
            ListEmptyComponent={
              <ThemedText style={styles.resultsEmpty}>
                {isRTL
                  ? "جرّب تصغير الخارطة أو تحريكها لمنطقة ثانية."
                  : "Try zooming out or panning to another area."}
              </ThemedText>
            }
          />
          )}
        </BottomSheet>
      )}

      <LoginPromptModal
        isVisible={showLoginPrompt}
        onClose={() => setShowLoginPrompt(false)}
        onLogin={() => {
          setShowLoginPrompt(false);
          bottomSheetRef.current?.dismiss();
          router.push("/(auth)/login");
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "white",
  },
  topOverlay: {
    position: "absolute",
    top: 0,
    width: "100%",
    zIndex: 10,
  },
  filterChips: {
    paddingHorizontal: 16,
    gap: 8,
    paddingBottom: 8,
  },
  filterChip: {
    backgroundColor: "white",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    alignItems: "center",
    gap: 8,
    ...Shadows.small,
  },
  filterChipText: {
    fontSize: 14,
    fontFamily: "IBMPlexSansArabic-Medium",
    color: "#1F2937",
  },
  bottomSheet: {
    borderTopStartRadius: 30,
    borderTopEndRadius: 30,
    ...Shadows.large,
  },
  sheetScrollContent: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 120,
  },
  cardContainer: {
    width: "100%",
  },
  cardHeader: {
    gap: 16,
  },
  chaletThumb: {
    width: 100,
    height: 100,
    borderRadius: 16,
    backgroundColor: "#F3F4F6",
  },
  imageCarouselContainer: {
    width: "100%",
    height: 250,
    borderRadius: 24,
    overflow: "hidden",
    backgroundColor: "#F3F4F6",
  },
  carouselImage: {
    width: SCREEN_WIDTH - 40,
    height: 250,
    resizeMode: "cover",
  },
  imageCountBadge: {
    position: "absolute",
    bottom: 12,
    end: 12,
    backgroundColor: "rgba(0,0,0,0.6)",
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  imageCountText: {
    color: "white",
    fontSize: 8,
    fontFamily: "IBMPlexSansArabic-Medium",
  },
  headerInfo: {
    flex: 1,
    justifyContent: "center",
    gap: 4,
  },
  chaletTitle: {
    fontSize: 14,
    fontFamily: "IBMPlexSansArabic-SemiBold",
    color: "#111827",
  },
  locationRow: {
    alignItems: "center",
    gap: 4,
  },
  chaletLocation: {
    fontSize: 14,
    color: "#6B7280",
    fontFamily: "IBMPlexSansArabic-Medium",
  },
  ratingRow: {
    alignItems: "center",
    marginTop: 4,
  },
  priceText: {
    fontSize: 14,
    fontFamily: "IBMPlexSansArabic-Bold",
    color: Colors.primary,
  },
  dot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#D1D5DB",
  },
  rightNavActions: {
    position: "absolute",
    end: 20,
    top: SCREEN_HEIGHT * 0.35,
    gap: 12,
    zIndex: 30,
  },
  navInfoCard: {
    flex: 1,
    backgroundColor: "white",
    height: 64,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
    ...Shadows.medium,
    paddingHorizontal: 20,
  },
  navInfoItem: {
    alignItems: "center",
    flex: 1,
  },
  navInfoVal: {
    fontSize: 14,
    fontFamily: "IBMPlexSansArabic-Medium",
    color: Colors.primary,
  },
  navInfoLbl: {
    fontSize: 8,
    color: "#9CA3AF",
    fontFamily: "IBMPlexSansArabic-Medium",
    textTransform: "uppercase",
  },
  navCircleFab: {
    width: 64,
    height: 64,
    borderRadius: 32,
    justifyContent: "center",
    alignItems: "center",
    ...Shadows.medium,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
  },
  navSeparator: {
    width: 1,
    height: 24,
    backgroundColor: "#E5E7EB",
  },
  navActionBtn: {
    backgroundColor: Colors.primary,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    marginTop: 12,
    alignSelf: "flex-start",
  },
  navActionText: {
    color: "white",
    fontSize: 14,
    fontFamily: "IBMPlexSansArabic-Medium",
  },
  enhancedInfoGrid: {
    marginTop: 24,
    paddingHorizontal: 0,
    gap: 8,
  },
  enhancedInfoItem: {
    flex: 1,
    alignItems: "center",
    backgroundColor: "#F8FAFC",
    paddingVertical: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#F1F5F9",
    ...Shadows.small,
  },
  enhancedInfoValue: {
    fontSize: 14,
    fontFamily: "IBMPlexSansArabic-Medium",
    color: "#1E293B",
    marginTop: 6,
  },
  enhancedInfoLabel: {
    fontSize: 8,
    fontFamily: "IBMPlexSansArabic-Medium",
    color: "#64748B",
    marginTop: 2,
    textTransform: "uppercase",
  },
  cardActionsWrapper: {
    marginTop: 24,
    paddingBottom: 20,
  },
  mainActionsRow: {
    gap: 12,
  },
  navOutlineBtn: {
    flex: 1,
    height: 54,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  navOutlineText: {
    fontSize: 14,
    fontFamily: "IBMPlexSansArabic-Medium",
    color: Colors.primary,
  },

  // New Design Styles
  mainInfoRow: {
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginTop: 20,
    paddingHorizontal: 0,
    width: "100%",
  },
  ratingSection: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#F8FAFC",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
  },
  ratingValue: {
    fontSize: 14,
    fontFamily: "IBMPlexSansArabic-Medium",
    color: "#1E293B",
  },
  titleSection: {
    flex: 1,
    paddingHorizontal: 12,
  },
  chaletTitleMain: {
    fontSize: 14,
    fontFamily: "IBMPlexSansArabic-SemiBold",
    color: "#111827",
  },
  chaletLocationSub: {
    fontSize: 14,
    color: "#6B7280",
    fontFamily: "IBMPlexSansArabic-Medium",
    marginTop: 2,
  },
  specsSection: {
    marginTop: 24,
    width: "100%",
  },
  sectionLabel: {
    fontSize: 14,
    fontFamily: "IBMPlexSansArabic-Medium",
    color: "#1E293B",
    marginBottom: 12,
    paddingHorizontal: 0,
  },
  specsContainer: {
    gap: 8,
    paddingHorizontal: 0,
  },
  specChip: {
    backgroundColor: "#F1F5F9",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
  },
  specText: {
    fontSize: 14,
    fontFamily: "IBMPlexSansArabic-Medium",
    color: "#334155",
  },
  routeButtonContainer: {
    marginTop: 20,
    width: "100%",
    alignSelf: "stretch",
  },
  favoriteBtn: {
    position: "absolute",
    top: 16,
    end: 16,
    backgroundColor: "white",
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: "center",
    alignItems: "center",
    ...Shadows.medium,
  },
  // Sits beside the heart: its 16 inset + 44 width + a 10 gap.
  shareBtn: {
    end: 70,
  },
  paginationDots: {
    position: "absolute",
    bottom: 16,
    width: "100%",
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 6,
  },
  footerSpacer: {
    height: 0,
  },
  footerContentInFlow: {
    backgroundColor: "white",
    paddingHorizontal: 20,
    paddingTop: 16,
    marginTop: 20,
  },
  stickyFooterMain: {
    backgroundColor: "white",
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
    paddingHorizontal: 20,
    paddingTop: 16,
    ...Shadows.large,
  },
  footerContent: {
    alignItems: "center",
    justifyContent: "space-between",
    gap: 20,
  },
  mapCardFlat: {
    backgroundColor: "white",
    borderRadius: 20,
    overflow: "hidden",
    ...Shadows.medium,
    marginVertical: 10,
    borderWidth: 1,
    borderColor: "#F1F5F9",
  },
  mapInner: {
    width: "100%",
    height: 180,
    backgroundColor: "#F3F4F6",
  },
  priceContainer: {
    flex: 1,
  },
  footerPrice: {
    fontSize: 14,
    fontFamily: "IBMPlexSansArabic-Bold",
    color: "#000000",
  },
  bookButtonCustom: {
    flexDirection: "row",
    alignItems: "center",
    height: 54,
  },
  buttonMainShape: {
    backgroundColor: Colors.primary,
    height: 54,
    paddingHorizontal: 20,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 16,
    zIndex: 2,
    minWidth: 100,
  },
  buttonSideShape: {
    backgroundColor: Colors.primary,
    width: 34,
    height: 44,
    borderRadius: 17,
    marginHorizontal: -12,
    zIndex: 1,
  },
  bookButtonText: {
    color: "white",
    fontSize: 14,
    fontFamily: "IBMPlexSansArabic-SemiBold",
  },
  loaderOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(255,255,255,0.3)",
    justifyContent: "center",
    alignItems: "center",
    zIndex: 1000,
  },
  filterLoadingPill: {
    position: "absolute",
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: Colors.white,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    ...Shadows.small,
    zIndex: 1001,
  },
  filterLoadingText: {
    fontSize: normalize.font(12),
    fontFamily: "IBMPlexSansArabic-Medium",
    color: Colors.primary,
  },

  // Advanced Filtering Styles
  searchBarContainer: {
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
    width: "100%",
  },
  mapBackBtn: {
    marginEnd: 10,
  },
  locateHeaderBtn: {
    // Same footprint as CircleBackButton so the two header controls match.
    width: normalize.width(38),
    height: normalize.width(38),
    borderRadius: normalize.width(19),
    backgroundColor: "white",
    alignItems: "center",
    justifyContent: "center",
    marginStart: 10,
    ...Shadows.small,
  },
  searchInputWrapper: {
    flex: 1,
    height: 56,
    backgroundColor: "white",
    borderRadius: 28,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    gap: 12,
    borderWidth: 1.5,
    borderColor: "#F1F5F9",
    ...Shadows.medium,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    fontFamily: "IBMPlexSansArabic-Regular",
    color: "#1F2937",
  },
  filterButtonCircle: {
    width: 52,
    height: 52,
    backgroundColor: Colors.primary,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
    ...Shadows.medium,
  },
  filterActiveDot: {
    position: "absolute",
    top: 12,
    end: 12,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: Colors.accent,
    borderWidth: 2,
    borderColor: Colors.primary,
  },

  // Modal Styles
  filterModalContent: {
    flex: 1,
    padding: 24,
  },
  filterModalTitle: {
    fontSize: 14,
    fontFamily: "IBMPlexSansArabic-SemiBold",
    color: "#111827",
    marginBottom: 24,
    textAlign: "center",
  },
  filterSection: {
    marginBottom: 24,
  },
  filterSectionLabel: {
    fontSize: 14,
    fontFamily: "IBMPlexSansArabic-Medium",
    color: "#374151",
    marginBottom: 12,
  },
  modalInput: {
    height: 52,
    backgroundColor: "#F9FAFB",
    borderRadius: 14,
    paddingHorizontal: 16,
    fontSize: 14,
    fontFamily: "IBMPlexSansArabic-Regular",
    color: "#111827",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  priceRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  priceSpacer: {
    width: 10,
    height: 1,
    backgroundColor: "#9CA3AF",
  },
  modalActions: {
    flexDirection: "row",
    gap: 12,
    marginTop: 10,
    paddingBottom: 20,
  },
  revComplexCardFlat: {
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    padding: 20,
    marginVertical: 10,
    borderWidth: 1,
    borderColor: "#F3F4F6",
  },
  revHeaderMerged: {
    alignItems: "flex-start",
    justifyContent: "space-between",
  },
  revRatingCornerMerged: {
    alignItems: "center",
    gap: 4,
    marginTop: 4,
  },
  revRateNumMerged: {
    fontSize: 16,
    fontFamily: "IBMPlexSansArabic-Medium",
    color: "#111827",
    lineHeight: 24,
  },
  userInfoRowMerged: {
    flex: 1,
    alignItems: "flex-start",
  },
  nameAndBodyMerged: {
    flex: 1,
  },
  reviewerNameMerged: {
    fontSize: 16,
    fontFamily: "IBMPlexSansArabic-SemiBold",
    color: "#111827",
    lineHeight: 26,
  },
  revMessageMerged: {
    fontSize: 14,
    color: "#6B7280",
    marginTop: 8,
    lineHeight: 22,
    fontFamily: "IBMPlexSansArabic-Regular",
  },
  avatarCircleMerged: {
    width: 60,
    height: 60,
    borderRadius: 30,
    overflow: "hidden",
    backgroundColor: "#F3F4F6",
  },
  userAvatarImgMerged: {
    width: "100%",
    height: "100%",
  },
  dateWrapperMerged: {
    marginTop: 20,
  },
  revTimeTextMerged: {
    fontSize: 13,
    color: "#9CA3AF",
    fontFamily: "IBMPlexSansArabic-Medium",
  },
  mapPreviewWrap: {
    position: "absolute",
    start: MAP_RESULT_CARD_INSET,
    end: MAP_RESULT_CARD_INSET,
    bottom: Math.max(insetsBottom, 12),
    backgroundColor: "white",
    borderRadius: 24,
    // No padding and clipped: the photo runs to the card's own edges, and the
    // rounded corners cut it rather than framing it in white.
    overflow: "hidden",
    zIndex: 20,
    ...Shadows.large,
  },
  resultsSheetBg: {
    backgroundColor: "white",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
  },
  resultsSheetHandle: {
    backgroundColor: "#E5E7EB",
    width: 60,
  },
  resultsHeader: {
    paddingHorizontal: 20,
    paddingTop: 2,
    // Generous gap under the count: it doubles as the clearance that keeps the
    // first card out of sight while the sheet is collapsed (the snap height is
    // measured from this header).
    paddingBottom: 20,
    alignItems: "center",
  },
  resultsTitle: {
    fontSize: 15,
    fontFamily: "IBMPlexSansArabic-SemiBold",
    color: "#111827",
    textAlign: "center",
  },
  resultsHint: {
    fontSize: 11,
    fontFamily: "IBMPlexSansArabic-Medium",
    color: "#9CA3AF",
    marginTop: 2,
  },
  resultsListContent: {
    paddingHorizontal: MAP_RESULT_CARD_INSET,
    paddingBottom: 120,
  },
  resultsCardWrap: {
    marginBottom: 32,
  },
  resultsEmpty: {
    textAlign: "center",
    color: "#9CA3AF",
    fontFamily: "IBMPlexSansArabic-Medium",
    fontSize: 12,
    marginTop: 24,
    paddingHorizontal: 24,
    lineHeight: 20,
  },
});

const filterBannerStyles = StyleSheet.create({
  container: {
    marginHorizontal: 16,
    marginTop: 0,
    marginBottom: 16,
    backgroundColor: Colors.white,
    borderRadius: 20,
    ...Shadows.small,
    borderWidth: 1,
    borderColor: "#F3F4F6",
    overflow: "hidden",
  },
  content: {
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  scrollContent: {
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F3F7FF",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    gap: 6,
  },
  pillText: {
    fontSize: 8,
    fontFamily: "IBMPlexSansArabic-Medium",
    color: Colors.primary,
  },
  clearBtn: {
    padding: 4,
    marginStart: 4,
  },
});
