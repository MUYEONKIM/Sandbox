import { Orchard } from './orchard';
import { Ranch } from './ranch';
import { nightScene } from '../ui/nightScene';
import { goodsCount, goodsLeft } from '../net/goods';
import { bedFrames } from '../art/fieldLeaves';
import Phaser from 'phaser';
import { DECOR_LIFT, groundPieces, paintGround, trimGroundSides, worldRect } from '../art/ground';
import { paintVillageField } from '../art/villageField';
import { bareBox, type BareRow, bareRows, type CurbBack, curbBackBox, curbNeighbours, curbRows, drawRows, paintBare, paintCurbs, warmBare, warmCurb } from '../art/bareGround';
import { BackdropFloorJob, type FloorFrame, type FloorShaders, hasBackdropFloor, paintBackdropPlaceholder, paintBackdropTurn, paintWorkGround, paintWorkGroundSteps, workShaders } from '../art/workGround';
import type { BackdropSource } from '../art/backdropFloor';
import {
  interiorOrigin,
  interiorPieces,
  interiorView,
  paintInterior,
  paintRailing,
} from '../art/interior';
import { paintBobber, paintPortal, paintRock, PORTAL_FRAMES, PORTAL_ORIGIN_Y, type Art } from '../art/props';
import { ensureSprites, kitchenRoomSprites, spriteViews, groundPoint, hasSprite, loadSpriteLater, sprite, spriteUrl, villageCap, villageViewFiles, type SpriteName } from '../art/sprites';
import { brightenBody } from '../art/moonlight';
import { borderInstalled } from '../net/townDecor';
import { borderTexture, BORDER_GROUPS } from '../art/townBorders';
import { assetUrl } from '../assetUrl';
import { DOOR_MARK, fieldKey, fieldSprite, isVillageArt, paintDoorMark, VILLAGE_ART } from './villageTurn';
import { anyModalOpen } from '../ui/modal';
import { openNpcTalk, type NpcTalkHandle, type NpcTalkOptions } from '../ui/npcTalk';
import { jobNpcFace, residentFace } from './npcFace';
import { chapterPortrait, npcPortrait, storyPortrait } from './npcPortrait';
import { AiTalk } from '../net/aiTalk';
import { loadNpcContent, loadResidentNames } from '../net/npcContent';
import { NpcAffinity } from '../net/npcAffinity';
import { npcAiTalk } from './npcAiTalk';
import { npcAsks } from '../net/npcAsks';
import { onExperience } from './experience';
import { npcGift } from './npcGift';
import { SouvenirField } from './souvenirs';
import { Fishing } from './fishing';
import { Mine, type MineJob } from './mine';
import { cookSpot, cookPlaceAt, cookPlaceTapped, cookTileNear } from './cooking';
import { CookSteam } from './cookSteam';
import type { CookWindow } from '../ui/cooking';
import type { CityShopWindow } from '../ui/cityShop';
import type { StallWindow } from '../ui/stall';
import type { KitchenGearWindow } from '../ui/kitchenGear';
import type { Eaten, StallId } from '../net/stalls';
import { tripOn } from '../net/trip';
import { KEEPERS } from './stalls';
import { eatSound } from '../sound/eat';
import { talkBackdrop } from './talkBackdrop';
import { fondOf } from '../net/npcRomance';
import { landmarkBook } from '../net/landmarkEvents';
import { quests, type Entry as Quest } from '../net/quests';
import { todoLine } from '../ui/quests';
import { supabase } from '../net/supabase';
import { moments, homecoming, type Moment, type MomentScene } from './moments';
import { cookBook } from '../net/cooking';
import { fishBook } from '../net/fishing';
import { cityDecor } from '../net/cityShop';
import { heartBook, type HeartScene, type StoryMoment } from '../net/heartScene';
import { favorBook } from '../net/favor';
import { openExtras } from '../net/extras';
import { npcHello } from '../net/npcHello';
import { heartNote, openHeartReplay, playHeartScene } from '../ui/heartScene';
import { npcFavor } from './npcFavor';
import { talkId } from './npcLines';
import type { BoxUi } from '../ui/box';
import { CUBE_ORIGIN_X, CUBE_ORIGIN_Y, cubeOriginY, paintCube } from '../art/cube';
import { GLASS_RAIL, NEIGHBOR, OFFICE_WALL, paintThinWall, thinWallOriginY, type ThinWallStyle } from '../art/partition';
import {
  blockArt,
  blockTile,
  BLOCKS,
  dropOf,
  footprintOf,
  isCeil,
  isCube,
  isDim,
  isDoor,
  isFlat,
  isFloorTile,
  isCurtain,
  isOff,
  isPaper,
  isRug,
  isWallDecor,
  isWallLike,
  isWindow,
  layerFrame,
  layerSheet,
  tileSheet,
  outdoorFrame,
  outdoorVariant,
  topOf,
  wallAxisMask,
  wallFrame,
  wallSheet,
  wallStyleHeight,
  CUBE_IDS,
  type BlockId,
} from '../blocks';
import { fieldTileFrame } from '../fieldTiles';
import { parkTileFrame } from '../parkTiles';
import { addFrameOnce, townTileFrame } from '../townTiles';
import { TOWN_SNOW_FRAMES } from '../townDecor';
import { CAFE_FURNITURE } from './cafe';
import { homeFurniture } from './homes';
import { villaFurniture } from './villaRooms';
import { TOWN_ROOMS } from './rooms/town';
import { KITCHEN_FURNITURE, KITCHEN_STATIONS } from './kitchenRoom';
import { FORGE_GLOW, FORGE_GLOW_AT, isShopRoom, shopFurniture, shopRoomSprites, SHOP_VIEW_ROOMS } from './shopRooms';
import { isStore, seatKind, toggleOf } from './furnitureUse';
import { CityView } from './cityView';
import { CITY_BLANK, CITY_PINNED, FLOOR_TINT, PhaseArt, Skyline, skylineArt, type CityArt } from './cityViews';
import { buildingSpec, checkCityBuildings, doorsInto, type BuildingSpec } from './cityBuildings';
import { bakesAhead, dressFurniture, dressProps, dressSprites, DRESS_VIEW_ROOMS } from './roomDress';
import { isLandmarkRoom } from './rooms/landmarks';
import { ROOM_AT, CITY_ROOMS, checkCityRooms, isCityRoom, LIFT, liftStops, roomBackDoors, roomFurniture, roomProps, roomSprites, VIEW_ROOMS, wellProps } from './cityRooms';
import { setRoomNight, WALL_ART } from '../art/roomLook';
import { OtherRides, type RideNote } from './otherRides';
import { RideView, type Passenger, type RideHost } from './rideView';
import { VIEW3D_ON } from '../view3d/on';
import { CityTransit, openPickList, ridesOf } from './cityTransit';
import { FAIR_FUN, FairFun } from './fairFun';
import { FairRides } from './fairRides';
import { LOOK_PRESETS } from './lookPresets';
import { DownTown } from './downTown';
import type { SchoolPlays } from './schoolPlays';
import { escalatorRide, StoreLife } from './storeLife';
import { RiverPlay } from './riverPlay';
import { RiverSide } from './riverSide';
import type { RiverNote } from '../net/river';
import { RIVER_SONG } from './riverSong';
import { tramDue } from './trams';
import { openPictures } from '../ui/pictures';
import { ensureWalkDoorTexture, intoDoor, WalkDoor, WALK_DOOR_HOLD_MS, WALK_DOOR_SIZE, WALK_DOOR_STEP_MS } from './walkDoor';
import { hillNpcSprites } from './hillNpcs';
import { inTalkRange, npcBubbleMs, NpcCrew, NPCS, npcsOf, type Npc, type NpcWindow } from './npcs';
import { BALCONY_RAIL_ART, USE_SEATS, type SeatInfo } from '../roomUse';
import type { DayPhase } from './daylight';
import {
  backWallHang,
  blockedWallCells,
  ensureRoomTextures,
  ensureWallDecorTexture,
  hangExtent,
  hangOnWall,
  paperedWallTexture,
  placeWallDecor,
  placeWallDecorAt,
  wallAtPoint,
  wallCellAt,
  wallFront,
  wallNext,
  wallOutline,
  viewSide,
  wallAlong,
  CEIL_MAPS,
  WALL_DECOR_MAPS,
  WALL_PAPER_OFF,
  type WallCell,
} from './roomArt';
import { FURNITURE_BLOCKS } from '../furniture';
import {
  BLOCK_HEIGHT,
  CEIL_Z,
  JUMP_MS,
  JUMP_TILES,
  MAX_STACK,
  BUILD_RANGE,
  RUN_SPEED,
  STEP_MS,
  TILE_H,
  TILE_W,
  PLAINS_SIZE,
  ZOOM,
} from '../config';
import { areaDepth, depthOf, gridToWorld, keepDepth, ORIGIN_Y, projectView, setView, tileCenter, toView, turnPoint, viewCell, viewDir, viewOrder, viewTurn, worldCell, worldToGrid } from '../iso';
import { placedBlock, shownBlock, viewAxis, viewMask } from './facing';
import { benchArt, benchTurnAt, isTownDeepSnow, isTownLeafy, isTownSnowBlock, TOWN_FURNITURE, TOWN_RAILS, townRailMask } from './townPlan';
import {
  addDecorRemoved,
  addFloorRemoved,
  beginDecorBuild,
  beginFloorBuild,
  decorAt,
  decorCells,
  decorEpoch,
  decorFreedCells,
  decorGoneAt,
  decorKey,
  floorGoneAt,
  floorGoneKeys,
  floorRemovableAt,
  isDecorGone,
  markDecorGone,
  markFloorGone,
  pendingDecor,
  pendingFloor,
  setDecorRemoved,
  setFloorRemoved,
  TOWN_DECOR,
  tileHidesCurb,
  townCellOpen,
  type TownDecor,
} from './townDecor';
import { cropOfSeed, isBlockItem, isGearRef, isPotion, isSeed, itemName, WEAPONS, type ItemId, type PotionId, type WeaponId } from '../items';
import type {
  Bounty,
  ChatMessage,
  GameSession,
  GroundItem,
  HarvestFail,
  HeldMemo,
  Motion,
  PlacedBlock,
  Posture,
  PlayerMove,
  PlayerShot,
  SessionEvents,
} from '../net/session';
import { dropFailText, type GroundUi } from '../ui/ground';
import type { TendAct } from '../ui/farmPanel';
import { GroundItems } from './drops';
import type { ChatBox } from '../ui/chat';
import type { Hud, RunStatus, Toast } from '../ui/hud';
import { COUNT } from '../ui/countUp';
import type { Minimap } from '../ui/minimap';
import type { ChapterMap } from '../ui/chapterMap';
import { personPin, worldMapHere, type WorldMap, type WorldMapState } from '../ui/worldMap';
import { myMapVisits } from '../net/mapVisits';
import { dotFont } from '../ui/dotFont';
import { mapTagLayer, type NameTags, type SideName } from '../ui/nametags';
import type { CastleWindow } from '../ui/castle';
import type { CasinoWindows } from '../ui/casino';
import { josaRo, noticeText, type Notice, type NoticeBar } from '../ui/notice';
import type { ElevatorWindow } from '../ui/elevator';
import type { BoardWindow } from '../ui/board';
import type { WantedPanel } from '../ui/wanted';
import type { ExchangeWindow } from '../ui/exchange';
import type { FameWindow } from '../ui/fame';
import type { OfficeWindow } from '../ui/office';
import type { ShopWindow } from '../ui/shop';
import type { ForgeWindow } from '../ui/forge';
import { alphaMask, opaqueAt, wholeAlpha } from './alphaMask';
import { Avatar, HOP_SLOW } from './avatar';
import { baseTextures, SMOKE_FRAMES } from './baseTextures';
import { lookBody, myBattleSheet, presetIndex, presetKey, presetLook, setMyLook, type Look, type LookPose } from './look';
import { lookCache } from './lookCache';
import { Mates, mateTag } from './mates';
import { MyMate } from './myMate';
import { isPlainMap, PLAIN_CAMPS, PLAIN_FLAG } from './plainMaps';
import type { CapArt } from './plainCaps';
import type { PlainHost, PlainTrip } from './plainTrip';
import type { RunTrip } from './runTrip';
import { isRunMap } from './runMaps';
import { isBetweenMap } from './run/betweenMaps';
import type { RunProp } from './runProps';
import { npcBodySheet, readyNpcBody } from './npcBody';
import { residentLook, residentName, residentSpec } from './residents';
import { lookTextures } from './lookTextures';
import type { MateNote } from '../net/mates';
import { lieSeat, sitSeat, type PetFollower, type PetSeat } from './petFollower';
import type { PetCare } from './petCare';
import { petNameOf, type PetKind, type SentMood } from './pets';
import type { PetAct } from '../net/pets';
import { BULLET_HEIGHT, Bullets, type BulletTarget } from './bullets';
import { sameArm, setGoldNight, type HeldArm } from './weaponGlow';
import { BlockChunks } from './blockChunks';
import { MapSheet } from './mapSheet';
import { TurnMotion, type Mover, type TurnThing } from './turnMotion';
import { CoverFader } from './covers';
import { KEEP_CLEAR_ALPHA, KeepClear } from './keepClear';
import { drawSpots, spotsWanted } from './hillSpots';
import { isTownRoad, wayEnds, wayPosts, waySprites, type WayEnd } from './waySigns';
import { type HillMapId, builtCells, capOff, HILL_MAP_IDS, hillGlows, hillMap, hillSprites, isHillMap, lampShut, onHillPath, rideKey, type HillMap, type HillRide, type HillShade, type HillSign, WIDE_MAPS } from './hillMaps';
import { GaleSky } from './galeSky';
import { StarSea } from './starSea';
import { AbyssSea } from './abyssSea';
import { BoneWind } from './boneWind';
import { CaveDrip } from './caveDrip';
import { CastleAir, hallGlows } from './castleAir';
import { HellAir } from './hellAir';
import { AshAir } from './ashAir';
import { DenAir } from './denAir';
import { COVER_MARK_DEPTH, COVER_TILE_DEPTH, HillLayer } from './hillLayer';
import { hillView, MAX_LEVEL, TERRACE, type Hill } from './terrain';
import { SPRAY_FOOT, SPRAY_FRAMES, SPRAY_H, SPRAY_MS, SPRAY_W, sprayArt } from '../art/spray';
import { STEAM_FRAMES, STEAM_MS, steamArt } from '../art/steam';
import { MIST_SCALE, mistFrame, paintMist } from '../art/mist';
import { gustArt } from '../art/gust';
import { StormWalls } from './cliffWall';
import { BEAM, beamArt, beamSpots, shadeArt, shadeCovers, shadeTint } from '../art/shade';
import { GLINT_FRAMES, GLINT_MS, GLINT_TONES, glintArt } from '../art/glint';
import { paintHillSteps } from '../art/terrainArt';
import { paintHillFloor } from '../art/hillFloor';
import { deepSnowArt } from '../art/deepSnow';
import { leafArt, leafFoot, leafKey, type Leaf } from '../art/mapleLeaf';
import { backdropTurnKey, BIG_FLOORS, FloorBaker, floorKey, interiorKey, LOBBY_ART, propArt, propStrips, removeFloorTexture, TURN_FLOORS, TURN_WORKS, workGroundKey } from './interiorTurn';
import { paintLobby, paintLobbyJob } from '../art/villaLobby';
import type { Economy, ShopTool } from './economy';
import { HOTBAR_SIZE, type Arm, type Inventory } from './inventory';
import type { Dir, Keys } from './keys';
import { formatNumber, levelNeed } from './level';
import { goldText, toGold, parseGold } from './gold';
import { generateMap, mapSize, Terrain, type Building, type GameMap } from './map';
import {
  arrivalFor,
  CASTLE,
  DEFAULT_MAP,
  EXCHANGE,
  isMapId,
  MAPS,
  OFFICE,
  portalColor,
  portalName,
  portalsOf,
  respawnTile,
  SHOP,
  SMITHY,
  TAVERN,
  CLINIC,
  BARN,
  KITCHEN,
  COOP,
  isAdventure,
  isDungeon,
  isIndoor,
  ADVENTURE_GATE,
  ADVENTURE_GATE_MAP,
  OLD_ADVENTURE_PORTAL,
  setCampStands,
  type AdventureMapId,
  type Area,
  type DungeonId,
  type MapId,
  type Portal,
  type WorkId,
  VILLAGE_DOORS,
  type VillageDoor,
} from './maps';
import { meleeTarget } from './melee';
import { findPath } from './path';
import { isGame } from './casino';
import { priceChange, STOCK_INFO, type Market } from './market';
import {
  CAFE_SIGN,
  CASINO_SIGN,
  EXCHANGE_TICKERS,
  EXCHANGE_HALL,
  EXCHANGE_HALL_SIGN,
  FLOORS,
  ANNEX_DOOR,
  ANNEX_SWITCH,
  BALCONY_DOOR_ART,
  BALCONY_RAILS,
  BALCONY_VIEW,
  HIDEOUT,
  TOWER4_DOOR,
  isVillaRoom,
  VILLA_HALL,
  VILLA_HALL_DOORS,
  VILLA_PLATE_LIFT,
  VILLA_ROOM,
  VILLA_ROOM_DOOR,
  isTower,
  TICKER_LIFT,
  EXIT_DOORS,
  EXIT_DOOR_FRAME,
  type PartitionKind,
  type TowerId,
} from './tower';
import { maxHpOf, type StatId } from './stats';
import { startTicker } from './ticker';
import { WorkFx } from './workFx';
import { Daylight, daylightShade, kstHour, phaseOf, type Point } from './daylight';
import { paintLightSwitch } from '../art/lightSwitch';
import { Flashlight } from './vision';
import { Gloom } from './gloom';
import type { BattleKind } from './battlefield';
import { paintCrater, paintHedgehog, paintSandbags } from '../art/battlefield';
import { inBuildReach, inReach, World, type Tile } from './world';
import { HUSH_HOLD_MS, openHush } from './hush';
import { inSafeZone, spawnCandidates, type MonsterKind } from './dungeon';
import { isMonsterTarget, MonsterField } from './monsters';
import { inWorkSafeZone, workOpenArea, workSpawnCandidates } from './workMonsters';
import { Chatter, CHATTER_CHECK_MS, CrowdChatter, type ChatterSpeaker, type CrowdSpeaker } from './chatter';
import { npcScenes, SceneStage } from './scenes';
import type { DungeonWindow } from '../ui/dungeon';
import type { MonsterMessage } from '../net/session';
import { isGate, type FenceEdge } from './farmLayout';
import { farmGlows, farmSprites } from './farmLand';
import { isField } from '../art/fieldPattern';
import { farmFenceSheet, FarmSails } from './farmView';
import { farmSiteGlows } from '../art/farmOutland';
import { Lights, type SteadyLight } from './lights';
import { GLOW_LOOKS, hillLightName, LIGHT_BLOCKS } from '../art/glow';
import { CableLines } from './cableLine';
import type { EventRoom } from './landmarkEvents/room';
import type { GuestLooks } from './landmarkGuests/looks';
import type { GuestSigns } from './landmarkGuests/signs';
import { mineState } from '../net/mine';
import { loadFarm, loadEconomy } from '../net/auth';
import type { JourneyGoal, JourneyPlace, JourneyStep } from '../net/guestJourney';
import { calledName, destination, guestName, journeyText, UNNAMED } from './landmarkGuests/route';
import { guestAct, guestTasks, guestTodos, landmarkSigns, type Guest, type Signs } from '../net/landmarkEvents';
import { BarnGap } from './barnGap';
import { Sights } from './sights';
import { PLAY_HINTS, Plays } from './plays';
import { markPressed, PressMarks, type Press } from './pressMarks';
import { Spotlight } from './spotlight';
import { StoryGuide } from './storyGuide';
import { firstRoom, landmarkMap, landmarkPin, readTask, storyTaskAt } from './storyTasks';
import { questPlace } from './questPlaces';
import { cropLine, errandKey, errandsOf, farmWords, gathered, live, needLine, pickErrand, waitLine, type Errand, type Stock, type Want } from './errand';
import { going, shutKey, trailExit, wayTo, type Trail } from './questTrail';
import { worldDir } from '../iso';
import {
  CAMP_AREA,
  CAMP_CAMERA_LIFT,
  CAMP_FIRE,
  CAMP_FLOOR,
  CAMP_LIGHTS,
  CAMP_NIGHT_TINT,
  CampSky,
  BLAZE_FLARE,
  FLAME_MS,
  FUEL,
  FUEL_GAP_MS,
  isFuelTile,
  propSeatAt,
  propSeatDepth,
  campSeatAt,
  seatFace,
  SPARKS,
  VILLAGE_CAMP_SIGNS,
  VILLAGE_FIRE,
  FLAME2,
  RIVER_FIRE,
  VILLAGE_MAILBOX,
  type FlameArt,
} from './campfire';
import { TorchLight, type TorchSpot } from './torches';
import type { Adventure } from './adventure';
import { AdventureBackdrop, backdropRegion, bitmapFlipWorks } from './adventureBackdrop';
import { hasMapBackdrop, MapBackdrop, setBackdropFilter } from './mapBackdrop';
import { outlandBrim } from './outland';
import { FARM_VIEW_PAD, OutlandLayer, threeSided } from './outlandLayer';
import { AdventureField } from './adventureField';
import { playBattle } from './adventureBattle';
import { loadAdventureArt, loadMapBg } from '../art/adventureArt';
import { adventureBattle, adventureMove, adventureReturn, adventureStart, adventureStartAt, type AdvResult } from '../net/adventure';
import { confirmReturn, failText, showAdventureResult, weaponInfoCard, type AdventureWindow } from '../ui/adventure';
import { extrasButton } from '../ui/extrasButton';
import { confirmHillReturn, HillReturn } from '../ui/hillReturn';
import { advEntry, advLampFrames, advLamps, advMap, decoArt, infernus, loadAdventureMaps, adventureMapsReady, monsterArt, monstersOf, trimMonsterSheets, type FieldMonster } from './adventureMaps';
import { paintAdventureGround } from '../art/adventureGround';
import { FIGHT_GAP_MS } from './adventureRules';
import { BattleIntro, LEAVE_MS, swirlKind } from './battleIntro';
import { bigText } from './adventure';
import { isCropId, cropStateText, FARM_DO_LABEL, FarmField, GRADE_NAME, isPlot, leftTick, ownerWord, plotAction, plotCardLines, plotSecond, ripeAt, sectorOf, showsCard, showsSeeds, votesText, type CropId, type Grade, type Plot, type PlotSituation } from './farm';
import type { CoopWindow } from '../ui/coop';
import { Modal } from '../ui/modal';
import { mapHelp } from '../ui/helpText';
import { element } from '../ui/dom';
import { byInput, TOUCH, touchMode } from '../ui/touch';
import { PULL_PX, Stick } from './stick';
import { sound } from '../sound/engine';
import { bgmForMap, isBossYard, toggleSfx, weaponSfx, zoneBgm, type SfxKey } from '../sound/catalog';
import { BGM_FADE } from '../sound/engine';
import { FAREWELL_LINE, otherPetLine, talkLine } from './petLines';
import { AwayCrew } from './awayFriends';
import { guestAtlas, ResidentCrew, type ResidentWalker } from './npcWalker';
import { DEEP_SNOW_FLAKE, DEEP_SNOW_MAPS, onTree, paintSnowGround, paintTreeGlow, SNOW_GROUND_MAPS, SNOW_MAPS, snowCapTexture, SnowFall, snowOn, XMAS, XMAS_GLOW_ALPHA, XMAS_SNOWY, XMAS_STAND, XMAS_TREE } from './xmas';
import { SNOW } from './season';
import { XmasTreeView } from './xmasTree';
import { XmasDecor } from './xmasDecor';
import { openTreeWindow } from '../ui/treeWindow';
import { openLookEditor } from '../ui/lookEditor';
import { saveLook } from '../net/look';
import { awayFriends, type AwayFriend } from '../net/mail';

/** F 안내를 다시 보는 간격(ms). 칸이나 방향이 바뀌면 바로 본다. */
const USE_HINT_MS = 150;
/** 작업장에서 F로 하는 일의 이름(nextUse) */
const WORK_HINTS: Partial<Record<MapId, string>> = { quarry: '돌 캐기', logging: '나무 베기', gathering: '채집하기', fishing: '낚시하기' };
/** 부탁의 물건을 구하러 왔을 때 위쪽 한 줄의 할 일 */
const JOB_WORDS: Partial<Record<MapId, string>> = { quarry: '바위로 가서 돌 캐기', logging: '나무로 가서 베기', gathering: '풀밭으로 들어가기', fishing: '물가에서 낚시하기' };

/** 부탁을 마친 알림과 다 모은 알림이 보이는 시간(ms) */
const QUEST_TOAST_MS = 6000;

/** 숨은 것의 귀띔을 듣는 단추(landmarkGuests/looks.ts, landmarkEvents/room.ts와 같은 말) */
const LOOK = '살펴보기';
/** 광산에서 큰 단추가 다른 일일 때 옆에 함께 보이는 작은 단추 */
const DIG = '캐기';
/** 광산에서 이만큼(칸) 다가온 몬스터부터 상대한다 */
const FOE_TILES = 4;
/** 광산에서 이만큼(칸) 가까이 산 몬스터가 있으면 캐기보다 공격하기가 먼저다. 방금 맞았으면 벽이나 바위 너머까지 더 넓게 본다 */
const NEAR_TILES = 3;
const HURT_TILES = 5;
/** 구해 오기에서 지금 이 맵에서 할 일. first면 옆 사람이나 문보다 큰 단추가 먼저다 */
type Job = MineJob & { first?: boolean };
/** 포탈 그림, 이름표, 미니맵 점이 있는 포탈인지 */
const showsPortal = (portal: Portal) => !portal.door && (!portal.secret || portal.light === true);

/** 가까이 갔을 때만 이름표와 미니맵 문 점을 보이는 건물의 맵(2026-12-29 첫 화면 정리). 이름표와는 맵 이름으로 맞춘다. */
const NEAR_ONLY: readonly MapId[] = ['casino', 'exchange', 'labor'];
/** 그 건물 바닥에서 내 칸까지 이 칸 수 안이면 가깝다(제가 정한 것) */
const NEAR_ONLY_TILES = 4;
/** 소문을 말하는 사람과의 거리(칸) */
const RUMOR_NEAR = 4;

/** 다인 대화 턴을 보는 간격(ms, 제가 정한 것) */
const SCENE_CHECK_MS = 200;

/** 창을 내리거나 다른 탭으로 가도 작업을 이어 가도록 확인하는 간격 */
const WORK_TICK_MS = 250;
/**
 * 서버가 작업을 연달아 이만큼 거절하면 일을 멈춘다. 예전에는 멈추지 않고 채집 시간마다 다시 물어서, 숨은 창에서도
 * Supabase에 에러가 끝없이 쌓였다(2026-11-13 사용자 보고).
 */
const HARVEST_FAILS_TO_STOP = 2;

/** 마우스 휠로 고를 수 있는 화면 배율(기본 ZOOM = 2). 반 단위라 도트가 덜 뭉개진다. 단계는 에이전트가 정했다. */
const ZOOM_LEVELS = [1, 1.5, 2, 2.5, 3];
/** 시작마을 장식 가리키기(2026-12-13): 가리킨 칸에서 화면 앞쪽으로 몇 칸까지 장식 그림을 견주는지. 가장 큰 가로수 그림이 85px(칸 높이 16px의 6배 안)이라 6(제가 정한 것) */
const DECOR_HIT_REACH = 6;
/** 휠을 굴릴 때 한 칸씩만 바뀌게 하는 간격 */
const ZOOM_STEP_MS = 120;
const ZOOM_KEY = 'camera-zoom';

function nearestZoom(zoom: number) {
  return ZOOM_LEVELS.reduce((best, level) => (Math.abs(level - zoom) < Math.abs(best - zoom) ? level : best));
}

/**
 * Q/E 화면 회전(2026-12-05, 공유 노트 plan-rotate-1205.md 1단계): 돌릴 수 있는 맵은 빌라 방 201~210이고,
 * 2026-12-06 1.5단계부터 건물 안 층(아이티공간 1·4·7·8층, 상점, 대장간, 노동청, 농협, 도박장, 증권거래소, interiorTurn.ts TURN_FLOORS)도,
 * 같은 날 2단계 2부부터 작업장 네 곳과 농장(TURN_WORKS), 엘리베이터 둘과 빌라 로비(TURN_FLOORS)도 돈다. 3단계부터 시작마을도 돈다(새 건물 그림 네 방향, 돌린 바닥 그림).
 * 다른 맵에서는 Q/E가 아무 일도 하지 않는다(제가 정한 것). 맵마다 마지막 회전을 이 브라우저에 기억한다(서버에는 저장하지 않음, 제가 정한 것).
 */
const canTurn = (id: string) => isVillaRoom(id) || TURN_FLOORS.has(id as MapId) || TURN_WORKS.has(id as MapId) || id === DEFAULT_MAP || id === 'mine';
/** 소품·포탈·자원 그림을 방향마다 다시 놓는 맵(건물 안 층과 작업장, 시작마을, 빌라 방은 따로) */
const turnMap = (id: MapId) => TURN_FLOORS.has(id) || TURN_WORKS.has(id) || id === DEFAULT_MAP;

/** 작업장 바닥 눈 얼룩(xmas.ts paintSnowGround)을 칠할 칸: 막히지 않은 땅만. 채석장은 흙길 눈이다. */
function snowKindOf(id: MapId, map: GameMap) {
  return (x: number, y: number): 'grass' | 'path' | null => {
    if (x < 0 || y < 0 || x >= map.size || y >= map.size) return null;
    const i = x + y * map.size;
    // 언덕 맵은 나무 밑도 같은 서리를 얹는다(칸 모양 풀빛 얼룩이 남지 않게).
    if (map.hill && isHillMap(id)) {
      if (map.terrain[i] !== Terrain.Ground || map.hill.crossingAt(x, y) === 'stones' || map.hill.isHollow(x, y)) return null;
      if (hillMap(id).warmWater && map.hill.isNearWater(x, y, 2)) return null;
      return map.hill.crossingAt(x, y) || onHillPath(hillMap(id), x, y) ? 'path' : 'grass';
    }
    if (map.terrain[i] !== Terrain.Ground || map.solid[i]) return null;
    return id === 'quarry' ? 'path' : 'grass';
  };
}

/** 같은 방향의 낮과 밤에는 압축한 두 원본을 다시 쓴다. 화면을 돌려도 GPU에는 합친 그림만 올린다. */
const fields = new Map<SpriteName, Promise<Blob[]>>();
function fieldFiles(name: SpriteName) {
  let files = fields.get(name);
  if (!files) {
    const bank = assetUrl(`sprites/${name.replace('ground-field', 'banks')}.webp`);
    files = Promise.all([spriteUrl(name), bank].map(async (url) => {
      const res = await fetch(url);
      if (!res.ok) throw new Error(String(res.status));
      return res.blob();
    }));
    fields.set(name, files);
    files.catch(() => fields.delete(name));
  }
  return files;
}

/** 시작마을 바닥을 푸는 작업 스레드를 기다리는 시간(개발 PC는 0.05~0.2초) */
const FIELD_WAIT_MS = 6000;

async function fieldBitmap(name: SpriteName, moon: boolean) {
  const [field, bank] = await fieldFiles(name);
  if (typeof OffscreenCanvas !== 'undefined' && typeof Worker !== 'undefined') {
    const bitmap = await new Promise<ImageBitmap | null>((resolve) => {
      const worker = new Worker(new URL('../art/townMoon.ts', import.meta.url), { type: 'module' });
      const finish = (image: ImageBitmap | null) => {
        clearTimeout(late);
        worker.terminate();
        resolve(image);
      };
      // 답이 오지 않으면 바닥이 끝내 비므로 아래에서 직접 푼다.
      const late = window.setTimeout(() => finish(null), FIELD_WAIT_MS);
      worker.onmessage = ({ data }) => finish(data);
      worker.onerror = () => finish(null);
      worker.postMessage({ field, bank, moon });
    }).catch(() => null);
    if (bitmap) return bitmap;
  }
  // OffscreenCanvas가 없는 브라우저도 개울과 마을을 함께 보여 준다.
  const decode = async (blob: Blob) => {
    const url = URL.createObjectURL(blob);
    const image = new Image();
    try {
      image.src = url;
      await image.decode();
      return image;
    } finally {
      URL.revokeObjectURL(url);
    }
  };
  const [town, edge] = await Promise.all([decode(field), decode(bank)]);
  const canvas = document.createElement('canvas');
  canvas.width = edge.width;
  canvas.height = edge.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: moon })!;
  ctx.drawImage(edge, 0, 0);
  ctx.drawImage(town, CAMERA_PAD_X, CAMERA_PAD_Y);
  if (moon) {
    const { moonColors } = await import('../art/townPalette');
    for (let y = 0; y < canvas.height; y += 32) {
      const area = ctx.getImageData(0, y, canvas.width, Math.min(32, canvas.height - y));
      moonColors(area);
      ctx.putImageData(area, 0, y);
      if (y % 128 === 0) await new Promise(requestAnimationFrame);
    }
  }
  return canvas;
}

// 접속할 때 다른 그림을 읽는 동안과 마을로 돌아오는 화면이 어두워지는 동안에 미리 푼다.
let readyField: { name: SpriteName; night: boolean; image: ReturnType<typeof fieldBitmap> } | null = null;
export function prepareVillageField() {
  const name = fieldSprite(savedTurn(DEFAULT_MAP));
  const night = phaseOf(kstHour()) === 'evening';
  if (readyField) return;
  const image = fieldBitmap(name, night);
  readyField = { name, night, image };
  image.catch(() => {
    if (readyField?.image === image) readyField = null;
  });
}

function* fieldJob(
  r: number,
  night: boolean,
  bare: (canvas: HTMLCanvasElement, r: number) => Generator<void, void, void>,
): Generator<void | null, HTMLCanvasElement, void> {
  const name = fieldSprite(r);
  const wait: { image?: ImageBitmap | HTMLCanvasElement | HTMLImageElement | null } = {};
  const ready = readyField;
  readyField = null;
  const match = ready?.name === name && ready.night === night;
  if (ready && !match) void ready.image.then((img) => { if ('close' in img) img.close(); }, () => undefined);
  const pending = match ? ready.image : fieldBitmap(name, night);
  pending.then((image) => (wait.image = image), async () => {
    try {
      await loadSpriteLater(name);
      wait.image = sprite(name);
    } catch {
      wait.image = null;
    }
  });
  while (wait.image === undefined) yield null;
  const image = wait.image;
  if (!image) return document.createElement('canvas');
  let canvas: HTMLCanvasElement;
  try {
    canvas = yield* paintVillageField(image, r);
  } finally {
    if ('close' in image) image.close();
  }
  const ctx = canvas.getContext('2d')!;
  if (canvas.width > PLAINS_SIZE * TILE_W) ctx.translate(CAMERA_PAD_X, CAMERA_PAD_Y);
  yield* bare(canvas, r);
  ctx.resetTransform();
  return canvas;
}

/** 나눠 굽는 일을 이 프레임에 다 한다(들어오자마자 누른 때처럼 기다릴 수 없을 때). */
function drain<T>(steps: Generator<void, T, void>): T {
  for (;;) {
    const next = steps.next();
    if (next.done) return next.value;
  }
}
/** 빌라 방 바닥·벽 그림 텍스처 이름(회전마다 한 장, 열 방이 같이 씀). 회전 0은 예전 이름 그대로 */
const villaRoomKey = (r: number) => (r ? `interior-villa-room-r${r}` : 'interior-villa-room');
const TURN_KEY = 'view-turn:';
/**
 * 90도 도는 애니메이션 길이(ms). 도는 동안 또 누르면 마지막 것 하나만 기억했다가 다 돈 뒤에 돈다.
 * 예전(1.5단계)의 0.14초 어둡기에서 밝히기와 0.25초 간격은 없앴다(사용자 "깜빡거리는 애니메이션은 이상하다").
 * 2026-12-06 처음 0.4초(제가 정한 것)에서 같은 날 0.25초로 줄였다(사용자 "너무 부드럽게 돈다. 좀 더 빠르게 돌려라.", 길이는 PM이 정함).
 */
const TURN_MS = 250;
/** 다 돈 뒤 움직이기 시작하면 카메라가 나를 따라가는 자리로 옮겨 가는 빠르기(ms, 지수 감쇠 시간, 제가 정한 것) */
const TURN_CAMERA_EASE_MS = 120;
/** 돌린 화면에서 맵 소품이 덮으면 반투명하게 둘 NPC 그림 위쪽 줄 수(머리와 어깨, 그림 22 × 40의 절반, 제가 정한 것) */
const NPC_HEAD_ROWS = 20;

/** 180도 돌린 그림에서 보는 쪽 */
const TURNED_FACE = { SW: 'NE', NE: 'SW', SE: 'NW', NW: 'SE' } as const;

/** 평면 깔개를 180도 돌려 그렸을 때(facing.ts shownBlock turned) 앉는·눕는 자리도 그림 기준점 둘레로 180도 돌린다. */
function turnSeat(seat: SeatInfo | undefined, turned: boolean): SeatInfo | undefined {
  if (!seat || !turned) return seat;
  return {
    sit: seat.sit?.map((spot) => ({ ...spot, dx: -spot.dx, dy: -spot.dy, face: TURNED_FACE[spot.face] })),
    lie: seat.lie && { head: [-seat.lie.head[0], -seat.lie.head[1]], foot: [-seat.lie.foot[0], -seat.lie.foot[1]], z: seat.lie.z },
  };
}

function savedTurn(id: string) {
  try {
    return (Number(localStorage.getItem(TURN_KEY + id)) || 0) & 3;
  } catch {
    return 0;
  }
}

function saveTurn(id: string, r: number) {
  try {
    if (r) localStorage.setItem(TURN_KEY + id, String(r));
    else localStorage.removeItem(TURN_KEY + id);
  } catch {
    // 저장하지 못해도 이번 접속 동안은 돈 채로 둔다.
  }
}

/** 이 브라우저에 기억한 화면 배율. 없거나 읽지 못하면 기본 배율 */
function savedZoom() {
  try {
    const value = Number(localStorage.getItem(ZOOM_KEY));
    return ZOOM_LEVELS.includes(value) ? value : ZOOM;
  } catch {
    return ZOOM;
  }
}

/** 몬스터를 움직이는 간격(호스트만). 탭이 숨어도 도는 시계로 돈다. */
const MONSTER_TICK_MS = 100;
/** 작업장 몬스터가 생길 차례에 서버에 다시 묻는 간격과, 서버가 답하지 않을 때 다시 묻기까지 */
const WORK_MONSTER_CHECK_MS = 5_000;
const WORK_MONSTER_RETRY_MS = 30_000;
/** 서버 kill_monster는 0.3초 안에 다시 부르면 거절한다. 조금 넉넉히 띄운다. */
const KILL_CLAIM_GAP_MS = 330;
const DEPTH_GROUND = 0;
const DEPTH_OVERLAY = 1;

/** 닉네임을 띄울 높이: 발에서 머리 위까지 (아트 픽셀) */
const HEAD_HEIGHT = 40;
/** 펫 말풍선이 떠 있는 시간(기획 4.1) */
const PET_BUBBLE_MS = 2500;
/** 남의 펫 말풍선 밑: 펫 머리(PetFollower.head)에서 기분 얼굴(16px)과 1px 틈 위(맵 px) */
const PET_BADGE_H = 18;
/** 남의 펫 이름표 자리: 기분 얼굴 오른쪽 끝(가운데에서 8px + 1px 틈)과 얼굴 가운데 높이(머리 위 9px, 맵 px) */
const PET_BADGE_HALF = 9;
const PET_BADGE_MID = 9;
/** 남의 펫 이름표·말풍선을 그리는 화면 가장자리 여유(맵 px) */
const PET_TAG_MARGIN = 24;

/** 남의 펫 머리 위 DOM 둘: 말풍선(say)과 이름표(name). text·until·자리(sayAt·nameAt)·talking은 바뀐 때만 DOM을 고치려고 둔 앞 값 */
interface OtherPetTag {
  say: HTMLElement;
  name: HTMLElement;
  text: string;
  until: number;
  sayAt: string;
  nameAt: string;
  talking: boolean;
  /** 이름 자리(화면 px)와 숨겼는지: 주인이 멀거나 다른 이름에 닿으면 숨긴다(nametags.ts range) */
  x: number;
  y: number;
  covered: boolean;
}
const PORTAL_TAG_HEIGHT = 44;
/** 길 끝 고리의 바닥 자리(월드 px)와, 나무가 이만큼(px 수) 가리면 비치게 둔다 */
const RING = { w: 44, h: 22, least: 80 };
/** 이 칸 수까지는 나무나 작은 소품, 넘으면 건물로 친다 */
const SMALL_PROP = 4;
/** 나가는 문 앞 고리의 이름은 그 위에 선 내 이름표보다 위에 단다(제가 정한 것) */
const EXIT_TAG_HEIGHT = 58;
/** 축사 너머로 비치는 고리의 진하기와, 지금 방향에서 축사의 맨 앞 */
const BEHIND_ALPHA = 0.6;
const BARN_FRONT = () => Math.max(...[BARN.x, BARN.x + BARN.w - 1].flatMap((x) => [depthOf(x, BARN.y), depthOf(x, BARN.y + BARN.d - 1)])) + 1;
/** 데리고 다니는 사람의 이름표를 주인 이름표 위에 쌓는 거리(맵 px) */
const MATE_TAG_NEAR = { x: 48, y: 32 };
/** 갈림길 쉼터의 통나무(land/pl-log)에 앉는 높이(px) */
const RUN_LOG_H = 9;
const PORTAL_FRAME_MS = 100;

/** 대화창 뒤에 까는 게임 화면의 가로 크기와 흐린 정도(제가 정한 것) */
const STILL_WIDTH = 560;
const STILL_BLUR = 1.2;
/** 접속했을 때 먼저 말을 거는 사람(helloFirst): 살피는 간격, 가만히 있어야 하는 시간, 한가해지기를 기다리는 시간, 그림을 기다리는 시간, 물은 뒤 다시 한가해지기를 기다리는 시간(ms, 제가 정한 것) */
const HELLO_STEP_MS = 250;
const HELLO_CALM_MS = 1500;
const HELLO_WAIT_MS = 120_000;
const HELLO_ART_MS = 1500;
const HELLO_LATE_MS = 8000;
/** 일을 마친 뒤의 말과 퀘스트: 인물과 배경 그림을 기다리는 가장 긴 시간(ms) */
const TALK_ART_MS = 250;

/** 연기가 나는 굴뚝 꼭대기의 위치 (건물 그림 기준 픽셀): 노동청 옥상 배기통, 대장간 벽돌 굴뚝(forge-art.md) */
const CHIMNEYS: Partial<Record<string, { x: number; y: number }>> = { inn: { x: 91, y: 3 }, smithy: { x: 93, y: 7 } };
const SMOKE_FRAME_MS = 240;
/** 클릭을 연달아 해도 안내가 쌓이지 않게 하는 간격 */
const NOTICE_MS = 2000;
/** 거둔 알림을 한 줄로 묶는 시간(2026-11-28 농장 UX 6번 "2초 안에 거둔 것") */
const HARVEST_TOAST_MS = 2000;
/** F를 이만큼 누르고 있으면 셋 다 한 번에(제가 정한 것, life-1127.md 2.2) */
const TEND_HOLD_MS = 500;
/** 한 번에 돌보기에서 한 칸도 바뀌지 않았을 때 알림(그 일의 0, 2026-11-28 농장 1-1) */
const TEND_NONE: Record<TendAct | 'all', string> = { harvest: '거둔 작물 0', plant: '심은 칸 0', praise: '칭찬한 칸 0', all: '돌본 칸 0' };
/** 한 작물에 칭찬·비난하는 간격(서버 vote_crop의 30분, 2026-12-02 사용자 "칭찬및 비난의 쿨타임을 30분으로 늘린다.") */
const VOTE_GAP_MS = 30 * 60_000;

/** 남이 솟는 바람을 탄 것으로 그리는 가장 먼 거리(칸) */
const GLIDE_TILES = 16;
/** 눌러서 걷는 길이 몬스터 곁 칸을 밟는 데 더 치는 값(칸) */
const MOB_DETOUR = 6;

/**
 * 건물 이름표를 다는 위치 (건물 그림 기준 픽셀, 이름표 아래 가운데). 2026-11-15 건물을 현대 도시풍으로 다시 그리며
 * art-source/town/make-town.cjs가 출력한 자리로 맞췄다. 아이티공간은 정문 앞에서도 보이게 타워 앞 모서리의 저층부 옥상 위다.
 */
const CASTLE_SIGN = { x: 176, y: 243 };
/** 상점: 옥상 MART 간판 위 */
const SHOP_SIGN = { x: 95, y: 32 };
/** 그 밖의 마을 건물: 지붕(옥상 간판) 위 가운데 */
/** hang: 이름표 위 가운데를 그 점에 둔다(아래로 늘어짐, 기본은 아래 가운데) */
const PLAIN_SIGNS: Partial<Record<string, { name: string; x: number; y: number; hang?: boolean }>> = {
  inn: { name: OFFICE.name, x: 64, y: 14 },
  tavern: { name: TAVERN.name, x: 64, y: 7 },
  thatched: { name: COOP.name, x: 66, y: 8 },
  smithy: { name: SMITHY.name, x: 64, y: 27 },
  // 동굴 언덕 꼭대기(디자인 세션 adventure-cave.md 1장이 권한 자리, 글은 에이전트가 정함)
  'cave-x': { name: '던전', x: 64, y: 4 },
  // 농장 거리의 큰 축사: 앞 지붕 처마 위(방향마다 자리는 villageTurn.ts VILLAGE_ART)
  [BARN.sprite]: { name: BARN.name, x: 99, y: 8 },
  // 빌라 옥탑 위(디자인 세션 11 villa.json sign)
  'villa/house': { name: '빌라', x: 92, y: 5 },
  // 성형외과(2026-12-06): 지붕 위 가운데
  clinic: { name: CLINIC.name, x: 64, y: 8 },
  // 주방(2026-12-24): 방향마다 자리는 villageTurn.ts VILLAGE_ART
  [KITCHEN.sprite]: { name: KITCHEN.name, x: 68, y: 8 },
  // 우체통(2026-12-06 사용자 "우체통 위에도, 다른 건물들 처럼 '우체통' 이라고 표시하도록 한다", PM 전달): 32 × 46 그림 꼭대기 (17, 1) 바로 위
  [VILLAGE_MAILBOX.sprite]: { name: '우체통', x: 17, y: 0 },
  // 광장 트리(같은 날 사용자 "중앙의 트리에도 '크리스마스 트리 꾸미기' 라고 표시되도록 한다", 이어서 "트리 안가려지게 트리 제일 아래에 놓고, 멘트를 'F 꾸미기' 로 변경한다"):
  // 다시 사용자 "'트리 꾸미기' 로 멘트바꿔줘": 글자는 '트리 꾸미기'이고 휴대폰도 같다(PM이 정함).
  // 192 × 310 그림에서 잎이 끝나는 줄(y 289) 바로 아래에 이름표 위 끝을 두고 아래로 늘어뜨려(hang), 배율 1~3 어디서도 트리 그림을 가리지 않는다.
  // 트리는 크리스마스 동안만 건물 목록에 있어(village.ts XMAS_PLAZA) 이름표도 트리와 같이 생기고 없어진다.
  [XMAS_TREE.sprite]: { name: '트리 꾸미기', x: XMAS_TREE.topStar.x, y: 290, hang: true },
};
/** 증권거래소: 옥상 가운데 */
const EXCHANGE_SIGN = { x: 99, y: 55 };
/** 층 그림은 바닥보다 위, 블록 설치 범위 표시보다 아래에 그린다. */
const DEPTH_INTERIOR = 0.5;
/** 이 폭(px) 이하는 휴대폰 화면으로 본다(조작 안내·창 접기와 같은 620px) */
const MOBILE_WIDTH = 620;
/**
 * 캠프파이어 맵에서만 쓰는 그림. 맵을 나가면 GPU에서 뺀다(마을과 같이 쓰는 장작더미·나무·산길 아치·산길 둘레 덤불·바위는 둠).
 * 2026-11-28 2판·넓힌 맵: 큰 불·불티·통나무 넷·그루터기·어린 전나무를 더하고, 1판 불·통나무를 뺐다.
 */
const CAMP_ONLY_TEXTURES = [
  'camp/floor',
  'camp/chair',
  'camp/chair-x',
  'camp/tent-a',
  'camp/tent-b',
  'camp/lantern',
  'camp/grill',
  'camp/arch-x',
  'camp/log-throw',
  'camp/sparks',
  'camp/log-a',
  'camp/log-b',
  'camp/log-c',
  'camp/log-d',
  'camp/stump',
  'camp/fir-s',
  'camp/fir-m',
  'campfire/pit',
  'campfire/blaze',
  'campfire/blaze-flare',
  'campfire/embers',
  'glow-camp-bonfire',
  'glow-camp-lantern',
  'glow-camp-arch',
] as const;
/** 밟고 지나가는 꽃과 풀 블록은 바닥 바로 위에 그려 캐릭터를 가리지 않는다. */
const DEPTH_DECAL = 0.6;
/** 시간대 색과 전쟁터 어둠은 모든 월드 그림 위에 덮는다(이름표, 창 같은 화면 UI는 그 위의 HTML이라 덮이지 않는다). */
const DEPTH_DAYLIGHT = 50_000;
/** 학교에서 눕거나 흔드는 소품(schoolPlays.ts) */
const SCHOOL_ART: ReadonlySet<string> = new Set(['city/rv-r-model', 'city/sg-r-bed', 'city/sc-r-skeleton', 'city/dt-r-bell']);
/** 숲의 그늘(art/shade.ts): 바닥과 바닥에 깐 것 위, 빛 웅덩이와 사람 아래 */
const DEPTH_SHADE = 0.65;
/** 사람 앞에 한 번 더 까는 달빛 줄기의 진하기. 빛 안에 선 사람이 살짝 밝아지는 만큼만 둔다. */
const BEAM_FRONT = 0.2;
/** 관람차 꼭대기에서 풍경을 보여 주는 시간(ms) */
const FAIR_VIEW_MS = 9000;
/**
 * 모험 맵 바닥 그림은 최근 들어간 셋만 남긴다(2026-11-21 맵 v5 56장, 에이전트가 정함). 64칸 한 장이 GPU 8.7MB에 CPU도 같은 만큼이라,
 * 들어간 맵을 모두 남기면 56장에 수백 MB가 된다. 처음 그리기는 화면이 어두운 맵 전환 때 약 0.13초(이 PC), 남아 있으면 바로 쓴다.
 */
const ADV_GROUND_KEEP = 3;
const DEPTH_DARKNESS = 50_001;
/** 시간대 색을 맵 바깥 여백까지 넉넉히 덮는 폭 (월드 픽셀) */
const DAYLIGHT_PAD = 2000;
/** 전쟁터의 불탄 나무 색 */
const BURNT_TINT = 0x6b5b50;
const BATTLE_ART: Record<BattleKind, () => Art> = { sandbag: paintSandbags, hedgehog: paintHedgehog, crater: paintCrater };
/** 4층 숨은 방 바닥은 층 그림 바로 위에 그린다. */
/** 같은 칸에 쌓인 블록끼리 위층을 나중에 그리도록 높이마다 더하는 깊이. 칸 하나의 깊이 차(10)보다 훨씬 작다. */
const STACK_DEPTH = 0.01;
/**
 * 방 꾸미기(2026-11-24) 깊이: 벽지는 층 그림(0.5) 바로 위, 벽걸이는 그 위, 바닥 타일은 깔개(0.6) 아래.
 * 바닥 타일은 따로 묶은 층(Layer) 하나에 넣어 캐릭터가 걸을 때 장면 정렬에서 빠진다.
 * 받치는 것(탁자, 의자, 침대) 위의 소품은 받치는 것의 깊이 바로 뒤(+ SUPPORT_DEPTH, 소품끼리는 자기 칸 차례)에 그린다.
 */
const DEPTH_WALLPAPER = 0.52;
const DEPTH_WALL_HANG = 0.53;
const DEPTH_FLOOR_TILE = 0.58;
/** 돌린 작업장에서 지키는 자원 칸: 칸 마름모 위로 더 보는 높이(px, 자원 그림 밑동, 제가 정한 것) */
const SPOT_GUARD_LIFT = 16;
const SUPPORT_DEPTH = 0.001;
/** 놓는 벽 높이(낮은 벽은 윗면 18이 높이다) */
/** 문: 문 칸 둘레(3 × 3)에서 모두 나간 뒤 닫힐 때까지(ms, room-rules.md 3.1) */
const DOOR_CLOSE_MS = 500;
/** 등·커튼을 한 사람이 다시 누를 수 있을 때까지(ms, room-rules.md 2절) */
const TOGGLE_GAP_MS = 500;
/** 방 전등 스위치 그림(켜짐·꺼짐)과 같은 사람이 다시 누르는 간격(서버 toggle_room_light는 방마다 1초) */
const SWITCH_ON = 'light-switch-on';
const SWITCH_OFF = 'light-switch-off';
const ROOM_LIGHT_GAP_MS = 1000;
/** 문을 여닫는 사이 반쯤 열린 그림을 보이는 시간(ms) */
const DOOR_HALF_MS = 150;
/** 꺼진 등에 끈 그림이 따로 없을 때 켠 그림에 칠하는 색 */
const OFF_TINT = 0x8890a8;
/** 놓는 벽의 보이는 면이 칸 뒤 모서리에서 떨어진 거리(칸, 벽 두께 6~10의 앞면 10/16) */
const WALL_FACE = 10 / 16;
/** 모험 맵 등불 시트 텍스처(public/sprites/adventure/adv-lights.png, 맵 자료와 함께 읽음) */
const ADV_LAMPS_TEXTURE = 'adv-lights';
/** 화면 안 남의 횃불 가운데 어둠을 걷고 빛을 두는 수(나와 가까운 차례, 2026-11-24 PM 전달 "화면 안 가까운 8명까지") */
const MAX_OTHER_TORCHES = 8;
/** 남의 횃불을 셀 때 화면 밖 여유(월드 px): 6칸 구멍의 가로 반지름보다 넉넉하게 */
const TORCH_VIEW_MARGIN = 160;
/** 횃불을 들거나 내린 것을 묶어 알리는 시간(ms) */
const TORCH_ANNOUNCE_MS = 300;

/**
 * 건물 층 안 벽 그림. 방을 나누는 벽과 유리 난간은 칸 가운데를 지나는 얇은 판(art/partition.ts)이고,
 * 엘리베이터 통과 덕트는 꽉 찬 콘크리트 덩어리(block-textures.png 칸 번호와 옆면 높이)다.
 */
const THIN_PARTITIONS: Partial<Record<PartitionKind, ThinWallStyle>> = { wall: OFFICE_WALL, glass: GLASS_RAIL };
const SOLID_PARTITIONS: Partial<Record<PartitionKind, { texture: number; height: number }>> = {
  core: { texture: 16, height: BLOCK_HEIGHT * 2 },
};
const HARD_GROUND = new Set(['cliffFoot', 'cliffLedge', 'cliffGap', 'cliffTop', 'star', 'cave', 'abyss', 'hell', 'cinder', 'dragon', 'castle']);
const WORLD_BACKGROUND = '#2c6f93';
const INDOOR_BACKGROUND = '#14141c';
/** 전쟁터처럼 늘 어두운 맵의 맵 바깥 색. 하늘색이면 어둠 밖이 밝게 튀어 보인다. */
const DARK_BACKGROUND = '#07090f';

/** 작물 밭은 칸 하나가 아니라 4칸 너비로 그려진다. 그림에서 밭 가운데 위치 */
const CROPS_CENTER = { x: 64, y: 58 };

/** 맵 가장자리에서도 캐릭터가 화면 UI에 가리지 않도록 카메라에 주는 여백 (아트 픽셀) */
/** 배경 위 바닥(낚시터)을 구울 때 한 프레임에 쓰는 시간(ms) */
const FLOOR_JOB_BUDGET_MS = 6;
/** 안 보이는 방향의 그림은 이만큼 가만히 서 있은 뒤에만 굽는다(2026-12-26 사용자 "주택가 버벅임이 심하다": 들어간 뒤 9초쯤 걷는 프레임이 끊겼다) */
const BAKE_STILL_MS = 500;
/** 느린 기기(FloorBaker.slow)는 이만큼 서 있어야 굽는다: 잠깐씩 설 때마다 느려지지 않게. 그 전에 화면을 돌리면 그때 굽는다(제가 정한 것) */
const BAKE_STILL_SLOW_MS = 3000;
/** Q·E를 눌러 그 방향 그림을 기다리는 동안 한 프레임에 굽는 시간 */
const TURN_BUDGET_MS = 24;
/** 높낮이가 있는 맵에 처음 들어갈 때 그 바닥을 한 프레임에 굽는 시간: 화면이 어두워지는 동안과 다 어두워진 뒤 */
const AHEAD_BUDGET_MS = 12;
const DARK_BUDGET_MS = 40;
/** 느린 기기에서 다 어두워진 뒤: 화면이 바뀌지 않는 동안이라 프레임을 길게 써서 그리는 품을 줄인다(2026-12-27, 작은 맵이 1.5초 안에 열리게). 40ms로 줄이면 OUTLAND_WAIT_MS 안에 바깥 숲을 못 구워 들어간 뒤에 숲이 뜬다(2026-12-30, 열 맵 가운데 넷) */
const DARK_SLOW_BUDGET_MS = 140;
/** 들어갈 준비가 다 된 뒤 맵 바깥 땅 그림을 어두운 화면에서 더 기다리는 시간. 넘으면 맵부터 보여 주고 이어서 굽는다(PC는 이 안에 끝나고 느린 휴대폰은 넘는다). */
const OUTLAND_WAIT_MS = 600;
const CAMERA_PAD_X = 80;
const CAMERA_PAD_Y = 110;

const FADE_MS = 200;
/** 되돌림 칸을 밟은 걸음이 끝난 뒤 입구로 옮긴다(한 칸 걷는 시간보다 조금 길게). */
const RESET_DELAY_MS = 160;
const MINIMAP_INTERVAL_MS = 100;

/** 프레임이 오래 끊겼을 때 캐릭터가 순간이동하지 않도록 한 프레임의 시간을 제한한다. */
const MAX_FRAME_MS = 100;
/** 탈것이 화면 밖 이만큼(월드 px)까지는 화면에 걸친 것으로 본다(유람선 그림이 100 × 88) */
const RIDE_MARGIN = 120;

/** 칸 이동의 이 지점까지는 방향을 바꿀 수 있다. */
const TURN_WINDOW = 0.5;

/** 총을 쏜 다른 플레이어의 총이 보이는 시간 */
const REMOTE_AIM_MS = 700;
/** 연사 무기는 이 수만큼 쏠 때 한 번만 알린다. 받는 쪽이 그만큼 나눠 그려서 통신량을 줄인다. */
const BURST = 3;
/** 재장전 원: 캐릭터 오른쪽 위에 지름 8(아트 픽셀). 진행을 12단계로 끊어 단계가 바뀔 때만 다시 그린다(forge-art.md 이펙트 5). */
const RELOAD_RING = { dx: 12, dy: -34, radius: 4, steps: 12 };
/** 산탄 한 알이 부채꼴 자리에서 더 틀어지는 폭 (라디안, 에이전트가 정함) */
const PELLET_JITTER = 0.035;
const RESPAWN_MS = 3000;
/** 휴대폰에서 다른 플레이어나 몬스터를 눌렀다고 보는 거리 (칸) */
const TAP_TARGET_TILES = 1.5;
/** 휴대폰에서 이만큼 누르고 있으면 길게 누르기(블록 회수)다(에이전트가 정함). */
/** NPC 머리 위 표시(하트, 부탁)를 다시 맞추는 간격(ms, 제가 정한 것) */
const NPC_MARK_MS = 2000;
/** 남이 데리고 다니는 NPC를 눌러 바로 이야기하는 거리(칸, 제가 정한 것) */
const MATE_TALK_TILES = 3;
const LONG_PRESS_MS = 450;
/** 길게 누르는 동안 손가락이 이만큼(화면 px) 넘게 움직이면 길게 누르기로 보지 않는다. */
const PRESS_SLOP_PX = 12;
const RESPAWN_RETRY_MS = 1000;

interface PortalSprite {
  portal: Portal;
  image: Phaser.GameObjects.Image;
  tag: string;
  /** 건물 안에서 밖으로 나가는 문 앞의 고리면 그 문. portal의 x·y는 문 앞 칸이다 */
  exit?: WalkDoor;
}

/** 건물에 붙은 이름표 */
interface Sign extends Tile {
  tag: string;
}

/** 언덕 맵 이정표 하나의 이름표: lift는 땅에서 올린 높이, dodge는 사람 이름표를 비켜 더 올린 높이(월드 px) */
interface HillPost {
  sign: Sign;
  at: HillSign;
  lift: number;
  shown: boolean;
  dodge: number;
}
/**
 * 길 끝 이름표 하나(waySigns.ts WayEnd). 나가는 곳이 화면에 보이면 이름은 그곳에 붙고, 화면 밖이면 가까이(WAY_END_NEAR칸) 있는 동안 화면 가장자리에 화살표와 함께 남는다.
 * foot은 나가는 곳의 땅 점(sign과 lift만큼 떨어짐), w·h는 이름표의 화면 크기(칸이 바뀔 때만 잼), arrow는 지금 단 화살표(없으면 이름만), spot은 지금 붙은 자리(waySpots의 번호).
 */
interface WayEndTag {
  sign: Sign;
  end: WayEnd;
  lift: number;
  near: boolean;
  arrow: string;
  spot: number;
  w: number;
  h: number;
}
/** 명소 한 곳의 사건 수(도감 한 쪽) */
const LANDMARK_EVENTS = 15;
/** 화면에서 이름표가 차지하는 네모(px): x는 가운데, y는 아래 끝 */
interface TagBox {
  x: number;
  y: number;
  w: number;
  h: number;
}
/** 길 끝 이름이 화면 가장자리에 남는 거리(칸), 화면 가장자리 여유(px), 단추와 작은 지도의 자리를 다시 재는 간격(ms). 제가 정한 것 */
const WAY_END_NEAR = 16;
const WAY_EDGE = 8;
/** 화면 밖의 다음 자리를 가리키는 화살표가 차지하는 크기(px, 비스듬히 돌린 것까지. storyGuide.css) */
const STORY_WAY = 66;
/** 다음 자리를 이만큼 넘게 가리는 것은 옅게 비친다(가린 넓이의 비율과 불투명도) */
const STORY_HIDDEN = 0.2;
const STORY_CLEAR_ALPHA = 0.3;
/** 다음 자리를 거듭 누른 것으로 보는 시간(ms) */
const SAME_TAP_MS = 900;
/** 이만큼(화면 px) 안이면 같은 자리를 다시 누른 것이다 */
const SAME_SPOT_PX = 30;
/** 방에 들어선 뒤 이야기의 다음 자리를 이만큼까지 기다린다 */
const STORY_WAIT_MS = 6000;
/** 저절로 걷다가 멈췄을 때 다시 걸어 보는 간격(ms), 같은 칸에서 해 보는 횟수, 사람이나 다음 자리를 기다리는 횟수 */
const TRAIL_RETRY_MS = 500;
const TRAIL_TRIES = 6;
const TRAIL_WAITS = 6;
const WAY_PANEL_MS = 1000;
/** 나가는 곳에 이름이 붙는 자리(이름표 아래 끝 가운데): 위(표지 높이), 바로 아래, 오른쪽, 왼쪽. 고리에 닿지 않게 띄운다(월드 px). */
const WAY_RING = { x: 24, y: 12 };
function waySpots({ w, h, lift }: WayEndTag, x: number, y: number, zoom: number) {
  const side = w / 2 + WAY_RING.x * zoom;
  return [
    [x, y - lift * zoom],
    [x, y + WAY_RING.y * zoom + h],
    [x + side, y + h / 2],
    [x - side, y + h / 2],
  ] as const;
}
/** 샛길 표지의 이름이 보이는 거리(칸, 제가 정한 것) */
const TRAIL_SIGN_NEAR = 6;
/** 가까운 이름만 보이게 다시 재는 간격(ms, 제가 정한 것) */
const TAG_RANGE_MS = 200;
/** 화면에서 오른쪽부터 시계 방향으로 여덟 방향 */
const WAY_ARROWS = ['→', '↘', '↓', '↙', '←', '↖', '↑', '↗'];
/** 칸 방향 (dx, dy)가 지금 보는 방향에서 화면에 놓이는 쪽의 화살표 */
function wayArrow(dx: number, dy: number) {
  const v = viewDir(dx, dy);
  return screenArrow(v.dx - v.dy, v.dx + v.dy);
}
/** 화면 방향 (x, y)에 가장 가까운 화살표 */
function screenArrow(x: number, y: number) {
  return WAY_ARROWS[((Math.round(Math.atan2(y, x) / (Math.PI / 4)) % 8) + 8) % 8];
}
/** 이정표의 판 하나: 화살표가 왼쪽을 보면 왼쪽 끝이, 오른쪽을 보면 오른쪽 끝이 뾰족하다 */
function wayPlank(arrow: string, text: string) {
  const plank = document.createElement('span');
  const side = '←↖↙'.includes(arrow) ? 'left' : '→↗↘'.includes(arrow) ? 'right' : 'flat';
  plank.className = `way-plank ${side}`;
  const face = document.createElement('span');
  face.textContent = side === 'right' ? `${text} ${arrow}` : `${arrow} ${text}`;
  plank.append(face);
  return plank;
}

/** 지금 하고 있는 한 칸 걸음. 방향을 바꿀 때 출발 칸으로 돌아가 다시 계산한다. */
interface Walk {
  from: Tile;
  /** 플레이어가 누른 방향. 벽을 따라 미끄러질 때는 실제 이동 방향과 다르다. */
  dir: Dir;
}

/** 누른 방향이 막혔을 때 대신 가 볼 방향. 벽을 따라가거나 벽 끝을 돌아가게 된다. */
function slideOptions({ dx, dy }: Dir): Dir[] {
  if (dx !== 0 && dy !== 0) {
    return [
      { dx, dy: 0 },
      { dx: 0, dy },
    ];
  }
  if (dx !== 0) {
    return [
      { dx, dy: -1 },
      { dx, dy: 1 },
    ];
  }
  return [
    { dx: -1, dy },
    { dx: 1, dy },
  ];
}

export class GameScene extends Phaser.Scene implements SessionEvents {
  world!: World;
  private mapId: MapId;
  /** 보스를 잡은 뒤 지역 곡으로 돌아갈 타이머 */
  private bossBgmTimer = 0;
  /** 이때까지는 남이 나타나도 포탈 소리를 내지 않는다(맵에 막 들어옴) */
  private quietArrivalsUntil = 0;
  /** 사람마다 걸음 수(발소리는 두 칸에 한 번, 1→2→3 돌아가며) */
  private readonly steps = new Map<string, number>();
  /** 모험 필드에 있을 때의 조우 게이지·띠 표시(2026-11-17) */
  private advField: AdventureField | null = null;
  /** 언덕 맵의 [귀환하기](2026-12-22). 처음 맵을 펼칠 때 만든다. */
  private hillReturn: HillReturn | null = null;
  /** 남겨 둔 모험 바닥 그림 키(최근 것이 앞, keepAdventureGround) */
  private advGrounds: string[] = [];
  /** 모험 전투를 서버에 묻거나 전투 화면을 보이는 중 */
  private advBusy = false;
  /** 마지막으로 모험 전투를 서버에 물은 시각(performance.now). 서버 2.5초 간격을 지키려고 */
  private advFoughtAt = -Infinity;
  /** 마지막 전투 창이 닫힌 때(3초 안에 또 싸우면 짧은 소용돌이) */
  private advClosedAt = -Infinity;
  /** 다른 사람의 모험 판 레벨(움직임·접속 상태와 전투 끝 알림으로 옴) */
  private readonly otherRuns = new Map<string, string | null>();
  /** 정보 칸·내 이름표에 그린 판 레벨(바뀔 때만 다시 그림) */
  private shownRunLevel: string | null = null;
  /**
   * 전투가 끝나 판 값을 넣는 동안만 true: 레벨 업 애니메이션은 전투 결과 칸 안에서 이미 보였으니(2026-11-18 사용자 "여기에 애니메이션이 있어야 된다")
   * 맵으로 돌아온 뒤 정보 칸 막대는 다시 돌리지 않고 끝 값으로 맞춘다. 위 HUD 금화는 배경이 걷힌 뒤 오른다(goldDelay, PM이 정함).
   */
  private runQuiet = false;
  /** 누른 몬스터: 옆 칸까지 걸어가 닿으면 싸운다(기획 19장 3번). */
  private advPending: FieldMonster | null = null;
  private me!: Avatar;
  private walk: Walk | null = null;
  /** 방향키 없이 Shift를 누르면 이 방향으로 대시한다. 처음에는 화면 아래를 본다. */
  private lastDir: Dir = { dx: 1, dy: 1 };
  /** 작물 곁 안내 창에 지난번 넣은 값. 모두 같으면 창을 고치지 않는다(docs/balance/farm.md 9.3 '그리는 법'). */
  private readonly farmCard = { plot: null as Plot | null, held: null as ItemId | null, seeds: -1, blocked: false, tick: 0, voteTick: 0 };
  private level: bigint;
  /** 이동 키 하나를 같은 칸에서 누르고 있는 중: "맵:x:y:키 코드", 그 칸에서 누르기 시작한 시각, 이미 열어 봤는지 */
  private hush: { place: string; since: number; tried: boolean } | null = null;
  /** 지금 레벨에서 모은 경험치 */
  private exp: number;
  private readonly others = new Map<string, Avatar>();
  /** 다른 사람이 보낸 기본 캐릭터 번호와 꾸밈 버전(2026-12-06 캐릭터 꾸미기 3단계). 꾸밈을 받으면 이것으로 그림을 다시 고른다. */
  private readonly otherLooks = new Map<string, { skin: number | null; ver: number | null }>();
  private bullets!: Bullets;
  private ground!: Phaser.GameObjects.Image;
  private ghost!: Phaser.GameObjects.Image;
  private marker!: Phaser.GameObjects.Graphics;
  private range!: Phaser.GameObjects.Graphics;
  /** 언덕의 절벽 그림 위에 그리는 놓기 범위(보기 줄마다 하나, drawRange). 평평한 맵에서는 만들지 않는다. */
  private readonly rangeRows: Phaser.GameObjects.Graphics[] = [];
  private readonly blockImages = new Map<string, Phaser.GameObjects.Image>();
  /** 맵에 박힌 장식 벽 그림 */
  private portalSprites: PortalSprite[] = [];
  /** 포탈과 안내판을 덮는 블록을 반투명하게 한다(src/game/keepClear.ts). */
  private readonly keepClear = new KeepClear();
  private signs: Sign[] = [];
  private hillPosts: HillPost[] = [];
  private wayEnds: WayEndTag[] = [];
  /** 문이 있는 바깥 건물의 이름표, 문, 바닥 칸(tapWalkDoor). 이름이 없는 집은 tag가 없다 */
  private doorSigns: { tag?: string; door: WalkDoor; base: Building }[] = [];
  /** 길 끝 이름이 비켜 설 이름표와 크기(px). 맵에 들어가 길 끝에 처음 가까워질 때 잰다. */
  private wayRocks: { sign: Sign; w: number; h: number }[] = [];
  /** 길 끝 이름이 피하는 화면 판(단추, 작은 지도)과 내 이름표의 크기, 판을 다시 잴 때 */
  private wayPanels: TagBox[] = [];
  private wayPanelAt = 0;
  private wayMe = { w: 0, h: 0 };
  /** 이정표 이름표를 마지막으로 셈한 내 칸과 배율, 다음에 다른 사람 때문에 다시 셈할 때 */
  private hillPostKey = -1;
  private hillPostAt = 0;
  /** 건물과 자원처럼 맵을 옮길 때 지워야 하는 그림 */
  private mapImages: Phaser.GameObjects.Image[] = [];
  private readonly covers = new CoverFader(this);
  /** 시작마을의 담은 길을 막지 않고 블록 놓기만 막는다. */
  private readonly borders = new Map<string, () => void>();

  private syncBorder(x: number, y: number) {
    this.borders.get(`${x},${y}`)?.();
  }

  private showBorders() {
    this.world.buildFilter = (x, y) => !this.borders.has(`${x},${y}`);
    const key = borderTexture(this);
    for (const { cells, axis, kind } of BORDER_GROUPS) {
      const installed = cells.map(({ x, y }) => borderInstalled(x, y));
      if (!installed.some(Boolean)) continue;
      const center = cells.length === 3 ? 1 : 0;
      const { x, y } = cells[center];
      const c = this.standPoint(x, y);
      const image = this.add.image(c.x, c.y, key, `${kind}-2`).setOrigin(0.5, 32 / 48).setDepth(depthOf(x, y));
      const face = () => {
        const dir = (viewTurn() + (axis === 'y' ? 1 : 0)) % 4;
        let mask = 0;
        cells.forEach((cell, i) => {
          if (installed[i] && !this.world.isOccupied(cell.x, cell.y)) mask |= 1 << (1 + (dir < 2 ? i - center : center - i));
        });
        image.setVisible(!!mask);
        if (mask) image.setFrame(`${kind}-${mask}`).setFlipX(!!(dir % 2));
      };
      cells.forEach((cell, i) => {
        if (installed[i]) this.borders.set(`${cell.x},${cell.y}`, face);
      });
      face();
      this.anchorToCell(image, x, y, face);
      this.blockChunks.add(image, x, y);
      this.mapImages.push(image);
    }
  }

  /** 모든 맵 크리스마스 장식(2026-12-06, 모험 맵·시작마을 빼고, xmasDecor.ts) */
  private readonly xmasDecor = new XmasDecor(this);
  /** 화면 밖 블록 그림을 덩어리째 숨긴다(src/game/blockChunks.ts). */
  private readonly blockChunks = new BlockChunks();
  private readonly mapSheet = new MapSheet(this);
  /** 언덕 맵의 뒤를 가리는 절벽 그림(hillLayer.ts). 평평한 맵에서는 비어 있다. */
  private readonly hills = new HillLayer(this, this.blockChunks);
  /** 먹구름 바다 위의 구름, 번개, 비(galeSky.ts). 그 하늘이 있는 맵에서만 움직인다. */
  readonly gale = new GaleSky(this);
  /** 잔잔한 검은 물 위의 별빛과 별똥별(starSea.ts). 그 물이 있는 맵에서만 움직인다. */
  private readonly starSea = new StarSea(this);
  /** 물속의 빛 그물, 해초, 물방울(abyssSea.ts). 물속 골짜기가 있는 맵에서만 움직인다. */
  private readonly boneWind = new BoneWind({ scene: this, tree: (x, y) => this.runTrees.get(`${x},${y}`) });
  private readonly abyssSea = new AbyssSea({ scene: this, tree: (x, y) => this.runTrees.get(`${x},${y}`), people: () => [this.me, ...this.others.values(), ...this.mates.mine(this.session.profile.id).map((mate) => mate.avatar)].map((avatar) => avatar.sprite) });
  /** 지하 강에 가끔 떨어지는 물방울과 물결(caveDrip.ts) */
  private readonly caveDrip = new CaveDrip(this);
  /** 성 안의 비 내리는 창, 샹들리에, 바닥의 비침(castleAir.ts) */
  private readonly castleAir = new CastleAir(this);
  /** 담으로 둘린 잿빛 마당에 내리는 재와 하늘에서 드리운 사슬(hellAir.ts) */
  private readonly hellAir = new HellAir(this);
  /** 검은 돌기둥 땅에 내리는 재, 용암의 불빛, 구름 속의 번쩍임, 덩굴 줄기(ashAir.ts) */
  readonly ashAir = new AshAir(this);
  /** 얼음 굴의 찬 안개, 반짝이는 금화, 입김(denAir.ts) */
  private readonly denAir = new DenAir({ scene: this, people: () => [this.me, ...this.others.values(), ...this.mates.mine(this.session.profile.id).map((mate) => mate.avatar)].map((avatar) => avatar.sprite) });
  /** 바깥 맵의 등과 조명 빛(2026-11-16, lights.ts) */
  private glows!: Lights;
  /** 바깥 맵의 KST 시간대 밝기 */
  private daylight!: Daylight;
  /** 횃불의 따뜻한 빛(웅덩이·빛무리, src/game/torches.ts) */
  private torchLight!: TorchLight;
  /** 내가 횃불을 들었는지(이동 알림에 싣는 값)와 마지막으로 알린 값, 알림 묶음 타이머 */
  private torchState = false;
  private torchSent = false;
  private torchTimer = 0;
  /** 고른 무기와 단계(이동 알림에 싣는 값, 2026-11-28 무기 금빛)와 마지막으로 알린 값. 횃불과 같은 묶음으로 알린다. */
  private armState: HeldArm | null = null;
  private armSent: HeldArm | null = null;
  /** 내 펫(2026-11-28): 상태는 PetCare(main.ts가 넣음), 마지막으로 알린 '종류:기분'. 횃불·무기와 같은 0.3초 묶음으로 알린다. */
  petCare: PetCare | null = null;
  /** 요리 창(2026-12-27, main.ts가 건다) */
  cookWindow: CookWindow | null = null;
  /** 사람이 지키는 가게 창(2026-12-25, main.ts가 건다) */
  cityShop: CityShopWindow | null = null;
  /** 음식을 사 먹는 가게 창(2026-12-26, main.ts가 넣는다) */
  stallWindow: StallWindow | null = null;
  /** 요리사가 파는 주방 설비 창(main.ts가 넣는다) */
  gearWindow: KitchenGearWindow | null = null;
  /** 걸어 둔 요리의 김. 주방과 캠프파이어에서만 만든다 */
  private cookSteam: CookSteam | null = null;
  private petSent = '';
  /** NPC 친밀도(2026-12-11 NPC 생활 3단계, net/npcAffinity.ts). 서버 시각 차이도 여기서 잰다(F-05). */
  private readonly affinity = new NpcAffinity();
  /** NPC AI 대화(2026-12-18, net/aiTalk.ts). 서버 스위치 ai.talk_on을 접속할 때 받고 60초마다 다시 본다. */
  private readonly aiTalk = new AiTalk();
  /** 지금 업무 창을 연 직업 NPC. 업무 창의 [이야기]가 이 NPC와 대화창을 연다(F-31). */
  private workNpc: Npc | null = null;
  /** 업무 창의 [이야기] 단추들(NPC가 연 창에서만 보임) */
  private talkButtons: HTMLButtonElement[] = [];
  /** 열린 NPC 대화창 */
  private npcTalk: NpcTalkHandle | null = null;
  /** 대화창이 열린 직업 NPC: 열린 동안 먼저 말 걸기 말풍선을 띄우지 않는다(대화창 대사와 겹침, 2026-12-12 제가 정한 것) */
  private talkingNpc: Npc | null = null;
  /** 펫 활동 셈(10분 틱): 마지막으로 본 내 칸 */
  private petLastTile: Tile | null = null;
  /** 맵 위 내 펫 말풍선(내 화면에만, 2.5초) */
  private petBubble: HTMLElement | null = null;
  private petBubbleTimer = 0;
  /**
   * 남의 펫 머리 위(사람 id마다): 말풍선(먼저 말 걸기·돌보기 답, until까지)과 지어 준 이름표(2026-11-30 ③). 둘 다 펫이 화면 안일 때만 보이고,
   * 이름표는 이름이 있을 때만 뜬다. 처음 쓸 때 만들고, 보이기·글·자리는 바뀐 때만 DOM을 고친다.
   */
  private readonly otherPetTags = new Map<string, OtherPetTag>();
  /** 남의 펫 이름표 자리를 고친 수(성능 재기용, window.sandbox로 읽음) */
  petTagMoves = 0;
  /** 펫 먼저 말 걸기(chatter.ts) */
  private readonly chatter = new Chatter();
  /** 직업 NPC·주민·행인 혼잣말(chatter.ts CrowdChatter, 2026-12-11) */
  private readonly crowd = new CrowdChatter();
  /** 다인 대화(scenes.ts, 2026-12-11 LIVELY): 일정에 잡힌 장면의 지금 턴을 SCENE_CHECK_MS마다 띄운다 */
  private readonly stage = new SceneStage();
  private nextSceneAt = 0;
  private nextTagRangeAt = 0;
  private nextChatterAt = 0;
  /** 전쟁터의 손전등 시야 */
  private flashlight!: Flashlight;
  private gloom!: Gloom;
  private readonly workFx = new WorkFx(this);
  /** 땅에 놓인 메모와 골드 */
  /** 허공 칸(닫힌 숨은 방)의 것은 그리지 않는다. */
  private readonly drops = new GroundItems(
    this,
    (x, y) => this.world.isVoid(x, y),
    (x, y) => this.world.groundLift(x, y),
  );
  /** 언덕 맵 바닥의 기념품(2026-12-24) */
  private readonly souvenirs = new SouvenirField(this, {
    lift: (x, y) => this.world.groundLift(x, y),
    walkable: (x, y) => this.world.isWalkable(x, y),
    here: () => this.me.tile,
    save: () => this.session.flush(),
    picked: (name, first) => {
      sound.play('pickup');
      this.hud.toast(name, first ? '도감에 새로 남았습니다' : '', first);
    },
    failed: () => void this.hud.toast('줍지 못했습니다'),
  });
  /** 탈것 그림(game/rideView.ts)이 쓰는 것. 내가 탄 것과 남이 탄 것이 함께 쓴다. */
  private readonly rideHost: RideHost = {
    lift: (x, y) => this.world.groundLift(x, y),
    afloat: (x, y) => this.waterUnder(x, y),
    spin: (ride, n) => this.fair?.spot(rideKey(ride), n) ?? this.downtown?.spot(ride.id) ?? null,
    hold: (ride, n, on) => this.fair?.hold(rideKey(ride), n, on),
    // 치우는 것은 탈것이 스스로 한다(맵을 떠날 때도 transit.leave와 otherRides.clear가 부름).
    image: (name) => this.add.image(0, 0, this.spriteTexture(name)),
    texture: (name) => this.spriteTexture(name),
    seen: (x, y) => {
      const view = this.cameras.main.worldView;
      return x > view.x - RIDE_MARGIN && x < view.right + RIDE_MARGIN && y > view.y - RIDE_MARGIN && y < view.bottom + RIDE_MARGIN;
    },
  };
  /** 다른 사람이 탄 탈것(2026-12-26, game/otherRides.ts) */
  private readonly otherRides = new OtherRides(
    this.rideHost,
    (id) => ridesOf(this.mapId).find((ride) => !ride.closed && ride.id === id),
    () => this.serverNow(),
    (id, at) => this.rideLight(id, at),
  );
  /** 정류장과 탈것(2026-12-24 건물 틀, game/cityTransit.ts) */
  private readonly transit = new CityTransit({
    mapId: () => this.mapId,
    here: () => this.me.tile,
    ...this.rideHost,
    cover: on => { this.cameras.main.setVisible(!on); },
    serverNow: () => this.serverNow(),
    hold: (ride, n, on) => this.fair?.hold(rideKey(ride), n, on, true),
    free: () => this.canAct && !this.me.moving,
    isWalkable: (x, y) => this.world.isWalkable(x, y),
    go: (map, at, then) => this.travel(map as MapId, then, at),
    land: (at) => {
      this.clearRoute();
      this.keys.releaseDirections();
      this.me.teleport(at);
      this.drawRange();
      this.session.sendMove(at.x, at.y, 0);
      this.session.saveLater(at);
    },
    getOff: (at) => {
      const cam = this.cameras.main;
      this.traveling = true;
      cam.once('camerafadeoutcomplete', () => {
        // 어두워지는 사이에 다 타고 내렸거나 쓰러졌으면 그대로 둔다.
        if (this.transit.locked) {
          this.transit.drop();
          this.clearRoute();
          this.keys.releaseDirections();
          this.me.teleport(at);
          this.drawRange();
          this.session.sendMove(at.x, at.y, 0);
          this.myMate.arrived();
        }
        this.traveling = false;
        cam.fadeIn(FADE_MS);
      });
      cam.fadeOut(FADE_MS);
    },
    walkTo: (tile) => {
      this.workGoal = null;
      this.walkTo(tile);
    },
    boarding: () => this.dropSeat(),
    boarded: () => {
      // 탈것 id, 탄 때, 자리 번호를 이동 알림 하나에 실어 한 번 보낸다. 타는 동안에는 더 보내지 않는다.
      this.session.sendMove(this.me.tile.x, this.me.tile.y, 0);
      this.myMate.arrived(this.transit.now?.id ?? null);
    },
    riders: () => this.ridersOf(this.session.profile.id, this.me),
    neighbor: (ride, n, wrap) => {
      if (!this.otherRides.size) return;
      for (const id of this.others.keys()) {
        const other = this.otherRides.of(id);
        if (!other || rideKey(other.ride) !== rideKey(ride)) continue;
        const gap = Math.abs(n - other.n);
        if (ride.id.startsWith('tram-')) return other.riders[0];
        if (/-carousel$/.test(ride.id) && Math.floor(n / 6) !== Math.floor(other.n / 6)) continue;
        if ((rideKey(ride) === 'fair-train' || ride.id === 'fair-coaster') && Math.floor(n / 2) !== Math.floor(other.n / 2)) continue;
        if (gap === 1 || gap === wrap - 1) return other.riders[0];
      }
    },
    pickSeat: (ride) => this.fair?.pick(rideKey(ride), ride.stand, this.otherRides.taken(rideKey(ride))) ?? 0,
    lamp: (at) => this.rideLight(this.session.profile.id, at),
    due: (ride) => (this.mapId === 'citydown' ? tramDue(ride, this.serverNow()) : undefined),
    waiting: (name, seconds) => void this.hud.toast(name, `${seconds}초 뒤 도착`),
    follow: (target) => {
      const cam = this.cameras.main;
      const to = target ?? this.me.focus;
      if ((cam as unknown as { _follow: unknown })._follow !== to && !this.turnMotion.busy) cam.startFollow(to, true, 1, 1, 0, target ? target.height / 2 : 0);
    },
    sign: (name, x, y, up) => {
      this.addSign(name, 0, 0);
      const sign = this.signs.find((s) => s.tag === `sign-${name}`);
      const lift = this.world.groundLift(Math.floor(x), Math.floor(y)) + up;
      if (sign) Object.assign(sign, { x: gridToWorld(x, y).x, y: gridToWorld(x, y).y - lift });
      this.anchorGroundTag(`sign-${name}`, x, y, lift);
    },
    root: () => document.getElementById('hud')!,
    maps: () => HILL_MAP_IDS,
  });
  /** 볼거리: 망원경처럼 옆에서 F를 하면 그림 넘기는 화면이 뜨는 물건(2026-12-25, game/sights.ts) */
  private eventRoom?: EventRoom;
  /** 랜드마크의 손님(landmarkGuests/): 밖의 신호 */
  private guestSigns?: GuestSigns;
  /** 랜드마크의 손님: 건물 앞의 살펴보기 */
  private guestLooks?: GuestLooks;
  /** 이야기를 시작한 뒤에는 귀띔 대신 다음 자리가 보인다(findStory) */
  private get looks() {
    return this.guestLooks && !storyTaskAt(this.mapId) ? this.guestLooks : undefined;
  }
  /** 살펴보기의 귀띔: 내 머리 위 말풍선 */
  private readonly tellMe = (text: string) => this.tags.say(this.session.profile.id, text, npcBubbleMs(text));
  /** 오늘 들을 소문: 그 사람 곁을 지날 때 머리 위에 한 번 */
  private rumor?: Signs['rumor'];

  private hearRumor() {
    const { rumor } = this;
    if (!rumor) return;
    const key = `guest-rumor-${this.session.profile.id}`;
    const day = rumor.day;
    if (localStorage.getItem(key) === day) {
      this.rumor = undefined;
      return;
    }
    const npc = this.npcs.all.find((n) => talkId(n.spec.id) === rumor.who);
    const resident = npc ? undefined : this.residents.all.find((w) => w.spec?.id === rumor.who);
    const who = npc ? { ...(npc.spec.stand ?? { x: npc.spec.x, y: npc.spec.y }), tag: npc.tag } : resident && { ...resident.tile, tag: resident.tag };
    if (!who || npc === this.talkingNpc || Math.max(Math.abs(who.x - this.me.tile.x), Math.abs(who.y - this.me.tile.y)) > RUMOR_NEAR) return;
    this.rumor = undefined;
    localStorage.setItem(key, day);
    this.tags.say(who.tag, rumor.text, npcBubbleMs(rumor.text));
  }

  /** 바깥 맵에 들어올 때 한 번: 서버가 준 신호가 있을 때만 그리는 코드를 받는다 */
  private async enterSigns(id: string) {
    const news = await landmarkSigns();
    if (!news || this.mapId !== id) return;
    this.rumor = news.rumor;
    const { looks } = news;
    if (looks) {
      const { GuestLooks } = await import('./landmarkGuests/looks');
      if (this.mapId !== id || this.guestLooks) return;
      this.guestLooks = new GuestLooks({
        map: id,
        here: () => this.me.tile,
        walk: (tile) => this.walkTo(tile),
        lift: (x, y) => this.world.groundLift(x, y),
        tell: this.tellMe,
      }, looks);
    }
    if (!news.signs.length) return;
    const { GuestSigns } = await import('./landmarkGuests/signs');
    if (this.mapId !== id || this.guestSigns) return;
    this.guestSigns = new GuestSigns({
      scene: this,
      here: () => this.me.tile,
      lift: (x, y) => this.world.groundLift(x, y),
      dark: () => (this.daylight.current === 'morning' ? undefined : DEPTH_DAYLIGHT + 0.25),
      over: (x, y) => {
        const b = this.world.map.buildings.find((b) => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.d);
        return b && Math.max(...propStrips(b, propArt(b.sprite as SpriteName, b.w, b.d)).map((spec) => spec.depth));
      },
    });
    this.guestSigns.enter(news.signs);
  }
  /** 누를 수 있는 것 위의 느낌표 */
  private pressMarks?: PressMarks;
  /** 명소 건물의 방마다 어느 곳인지. 그 문이 있는 맵에서 한 번 읽는다 */
  private landmarkSites?: Readonly<Record<string, { site: string }>>;
  private fuelGoal = false;
  private eventArt = new Map<string, readonly Phaser.GameObjects.Image[]>();

  private async enterEvents(id: string) {
    const spots = CITY_ROOMS[id]?.spots;
    if (!spots) return;
    const { locations } = await import('./landmarkEvents');
    if (!locations[id]) return;
    const { site, load } = locations[id];
    const [{ EventRoom }, { script, cues }] = await Promise.all([import('./landmarkEvents/room'), load()]);
    if (this.mapId !== id || this.eventRoom) return;
    this.eventRoom = new EventRoom({
      scene: this,
      stopWalk: () => this.clearRoute(),
      here: () => this.me.tile,
      walk: tile => { this.workGoal = null; this.walkTo(tile); },
      face: tile => this.me.face(Math.sign(tile.x - this.me.tile.x), Math.sign(tile.y - this.me.tile.y)),
      nap: tile => this.sitOn(tile, 'lie'),
      lying: () => this.seated?.kind === 'lie',
      say: line => this.tags.say(mateTag(this.session.profile.id), line, npcBubbleMs(line)),
      tell: this.tellMe,
      mate: () => this.myMate.note?.id,
      names: () => [this.session.profile.nickname, this.myMate.note?.name ?? ''],
      now: () => this.serverNow(),
      storage: 'landmark-stars-' + this.session.profile.id,
      floor: () => this.interiorFloor,
      pair: stand => this.eventPair(id, stand),
      texture: name => this.spriteTexture(name),
      art: tile => this.eventArt.get(tile.x + ',' + tile.y) ?? [],
      sit: tile => {
        if (!propSeatAt(this.mapId, tile.x, tile.y)) return false;
        if (inReach(this.me.tile, tile) && this.useFurniture(tile)) return true;
        this.walkTo(tile);
        this.seatGoal = tile;
        return true;
      },
      walkable: tile => this.world.isWalkable(tile.x, tile.y),
      obscured: tile => this.storyOcclusion(tile, 42),
      door: tile => this.world.portals.some(p => Math.abs(p.x - tile.x) <= 2 && Math.abs(p.y - tile.y) <= 2),
      meet: (guest, background) => this.meetGuest(guest, background),
      story: () => !!storyTaskAt(id),
      journey: () => this.roomStep(),
      start: step => this.stepPress(step, step.place)?.press(),
      passing: () => this.passing,
    }, site);
    await this.eventRoom.enter(id, spots, script, cues);
  }

  /** 랜드마크의 손님에게 말 걸기: 아직 못 만났으면 만남의 이야기, 만난 뒤에는 보통 대화 */
  private async meetGuest(guest: Guest, background?: string) {
    const root = document.getElementById('hud');
    if (!root || this.npcTalk || this.meetingGuest || (!background && anyModalOpen())) return;
    const world = this.world;
    this.meetingGuest = true;
    this.stopWork();
    this.clearRoute();
    this.keys.releaseDirections();
    try {
      if (guest.state === 'act') {
        this.pass();
        const after = background !== undefined;
        const line = storyTaskAt(this.mapId)?.line;
        const { closeOnBack } = await import('../view3d/look');
        const letter = background && guest.hand.text?.length && guest.hand.journey
          ? await import('./landmarkGuests/hand') : undefined;
        if (world !== this.world) return;
        const picks = await new Promise<Record<string, string> | null>(resolve => {
          const modal = openHeartReplay(root, {
            npc: guest.id, seq: 0, title: '', slot: 'any', backdrop: null, script: after ? guest.after : guest.before,
            flags: {}, memory: {}, cast: { [guest.id]: guestName(guest) }, again: false, ending: false, join: guest.join,
          }, {
            still: background ? undefined : () => this.talkStill(), backdrop: background || undefined,
            me: this.session.profile.nickname, slot: heartBook.slotNow(),
            portraitOf: id => background && guest.hand.journey ? undefined : storyPortrait(id), fond: () => true,
            cover: on => this.cameras.main.setVisible(!on),
            closed: result => { unhook(); release?.(); resolve(result); },
          });
          const unhook = closeOnBack(() => modal.close());
          // 확대한 그림이 뒤에 남아 있다: 지문에서는 그림만, 말하는 줄에서는 그림을 물리고 사람을 세운다(heartScene.css)
          if (background && !guest.hand.journey) modal.box.classList.add('act-after');
          const release = letter?.focusLetter(modal, guest.hand);
          const figure = modal.box.querySelector<HTMLElement>('.vn-char');
          if (figure) figure.style.opacity = String(guest.clear / 100);
        });
        if (!picks || world !== this.world) return;
        const ok = await guestAct(guest, after, picks);
        if (!ok) {
          this.tellMe('저장하지 못했습니다.');
          void this.eventRoom?.refresh();
        } else if (after) guestTasks.drop(line);
        if (ok && after && guest.seq === 5) {
          await Promise.all([heartBook.load(true), loadNpcContent([guest.id])]);
        }
        return ok;
      }
      if (guest.state === 'home') {
        await Promise.all([this.affinity.load().catch(() => undefined), loadNpcContent([guest.id]), heartBook.load()]);
        if (this.world !== world || this.npcTalk || anyModalOpen()) return;
        const line = this.npcs.dialogLine(guest.id, this.affinity.pointsOf(guest.id), false, this.serverNow());
        this.openTalkWith({ id: guest.id, name: guest.name }, [line], { together: true, intro: true });
        return;
      }
      const [scene] = await Promise.all([heartBook.ready(guest.id), storyPortrait(guest.id)?.load]);
      if (!scene || this.world !== world || this.npcTalk || anyModalOpen()) return;
      const picks = await new Promise<Record<string, string> | null>((closed) => {
        openHeartReplay(root, { ...scene, cast: { ...scene.cast, [guest.id]: '???' } }, {
          still: () => this.talkStill(),
          me: this.session.profile.nickname,
          slot: scene.slot === 'any' ? heartBook.slotNow() : scene.slot,
          portraitOf: storyPortrait,
          fond: () => true,
          cover: (on) => this.cameras.main.setVisible(!on),
          closed,
        });
      });
      if (!picks) return;
      await heartBook.done(scene, picks);
      if (this.world === world) await Promise.all([this.eventRoom?.met(), loadNpcContent([guest.id])]);
    } finally {
      this.meetingGuest = this.passing = false;
      this.pressMarks?.soon();
    }
  }

  private meetingGuest = false;
  /** 이야기의 한 걸음을 하고 다음 걸음을 받을 때까지. 그동안 위의 줄, 화살표, 큰 단추가 없다 */
  private passing = false;

  private pass() {
    this.passing = true;
    this.setStory('', undefined);
  }

  private journey?: string;
  private escort?: JourneyStep;
  private returnWalk?: string;
  private readonly said = new Set<string>();
  private journeyGoal?: { at: Tile; open(): void };
  private nextAct?: string;
  private observedSteps?: JourneyStep[];
  private observedLines?: readonly string[];

  private get currentStep() {
    const list = guestTasks.journeys;
    return list.find(s => s.id === (this.escort?.id ?? this.journey)) ?? list.find(s => s.place.map === this.mapId);
  }

  private roomStep() {
    const step = this.currentStep;
    return step?.place.map === this.mapId && step.id !== this.escort?.id ? step : undefined;
  }

  private updateJourney() {
    const list = guestTasks.journeys;
    if (this.observedSteps === list) return;
    const old = this.observedSteps;
    this.observedSteps = list;
    const lines = guestTasks.lines, before = this.observedLines;
    this.observedLines = lines;
    if (this.nextAct && !lines.includes(this.nextAct)) this.nextAct = undefined;
    if (!this.trail?.who && !this.trail?.place && (before || lines.length === 1)) {
      const added = lines.find(line => !before?.includes(line) && readTask(line));
      if (added) this.nextAct = added;
    }
    if (!list.length && !old?.length) return;
    if (isRunMap(this.mapId)) this.road?.guestHunts(old);
    if (this.escort && !list.some(s => s.id === this.escort?.id && s.started && s.kind === 'walk')) this.setEscort();
    if (this.trail?.journey) {
      const now = list.find(s => s.line === this.trail?.journey?.line);
      if (!now) this.endTrail();
      else {
        this.trail.journey = now;
        this.trail.map = '';
        this.syncTrail(this.trail);
      }
    }
    if (!this.escort && !this.trail) {
      const added = list.find(s => !old?.some(t => t.line === s.line));
      if (added) {
        this.journey = added.id;
        this.nextAct = undefined;
      }
    }
    void this.eventRoom?.showJourney();
    this.pressMarks?.soon();
  }

  private setEscort(step?: JourneyStep) {
    this.escort = step;
    if (step) this.returnWalk = undefined;
    this.said.clear();
    this.mates.drop('journey');
    this.showEscort();
    void this.eventRoom?.showJourney();
  }

  private showEscort() {
    const s = this.escort;
    if (!s) return;
    this.mates.sync('journey', this.me, { kind: 'npc', id: s.id, name: guestName(s) });
  }

  private stepText(step: JourneyStep) {
    const errand = this.errandOf(step);
    const crop = errand && !this.farm && cropLine(errand);
    if (crop) return crop;
    if (errand?.until) return waitLine(errand);
    if (errand?.of) return needLine(errand);
    if (errand) {
      const { count, have } = errand.wants[0] ?? errand.goal;
      return `${(errand.goal as JourneyGoal).todo || step.todo}\u00a0·\u00a0${have}/${count}`;
    }
    return journeyText(step, false, this.escort?.id === step.id, this.returnWalk === step.line);
  }

  private escortLine() {
    const s = this.escort;
    if (!s || this.said.has(this.mapId) || !this.canAct || this.meetingGuest) return;
    const mate = this.mates.of('journey');
    if (!mate) return;
    this.said.add(this.mapId);
    const line = s.bubbles?.[this.mapId];
    if (line) this.tags.say(mate.tag, line, npcBubbleMs(line));
  }

  private guestHost() {
    const world = this.world;
    return {
      me: this.session.profile.nickname,
      parent: document.getElementById('hud')!,
      still: () => this.talkStill(),
      alive: () => this.world === world && !this.traveling,
      cover: (on: boolean) => this.cameras.main.setVisible(!on),
      failed: () => this.tellMe('저장하지 못했습니다.'),
      walk: (step: JourneyStep) => this.setEscort(step),
      refresh: async (step: JourneyStep) => {
        const has = (kind: string) => step.goals.some(g => g.kind === kind);
        await Promise.all([
          has('food') && cookBook.refresh(),
          has('fish') && fishBook.reload(),
          has('ore') && mineState().then(state => { this.mine.state = state ?? this.mine.state; }),
          has('crop') && loadFarm().then(({ crops, stock }) => {
            if (crops.length) this.economy.setFarm(crops, stock);
          }),
          has('stash') && loadEconomy().then(({ stash }) => {
            for (const g of step.goals) if (g.kind === 'stash') this.economy.setStashCount(g.id, stash.find(v => v.item === g.id)?.count ?? 0);
          }),
        ]);
      },
    };
  }

  private async meetStep(step: JourneyStep) {
    if (this.meetingGuest || !this.canAct || !guestTasks.journeys.some(s => s.line === step.line)) return;
    const host = this.guestHost();
    const lines = guestTasks.lines;
    this.journey = step.id;
    this.endTrail();
    this.meetingGuest = true;
    this.pass();
    this.stopWork();
    this.clearRoute();
    this.keys.releaseDirections();
    let follow: string | undefined;
    try {
      const [{ playJourney }] = await Promise.all([import('./landmarkGuests/journey'), this.session.flush()]);
      if (!host.alive() || anyModalOpen()) return;
      const done = await playJourney(host, step, this.escort?.id === step.id);
      if (!host.alive() || !done) return;
      if (done.speaker) {
        this.storyContacts.add(done.speaker);
        try { localStorage.setItem(this.contactKey(done.speaker), '1'); } catch { /* 이번 접속 동안 기억한다. */ }
      }
      const next = guestTasks.journeys.find(s => s.id === step.id);
      this.nextAct = next ? undefined : guestTasks.lines.find(line => !lines.includes(line) && readTask(line));
      await this.eventRoom?.refresh();
      if (done.next) follow = next?.line ?? this.nextAct;
    } finally {
      this.meetingGuest = this.passing = false;
      this.pressMarks?.soon();
    }
    if (host.alive() && follow) this.aimStory(follow);
  }

  private walkJourney(at: Tile, open: () => void) {
    if (!this.canAct) return;
    if (!this.me.moving && this.me.tile.x === at.x && this.me.tile.y === at.y) return open();
    this.walkTo(at);
    this.journeyGoal = { at, open };
  }

  /** 둘레가 모두 막힌 건물 한가운데라면 가장 가까운 건축물의 문. 없으면 그 자리 */
  private nearDoor(at: Tile): Tile {
    const far = (t: Tile) => Math.hypot(t.x - at.x, t.y - at.y);
    return this.world.portals.filter(p => isLandmarkRoom(p.to) && far(p) < 8).sort((a, b) => far(a) - far(b))[0] ?? at;
  }

  /** 이야기의 싸움을 하러 와서 원정의 돌문 앞에 섰다: 곁에 온 사람보다 돌문이 먼저다 */
  private get atStoryGate() {
    return this.storyPlace?.id === 'journey:trip' && this.campGate?.world === this.world && this.plays.atTripGate();
  }

  private stepPress(step: JourneyStep, target: JourneyPlace): Press | undefined {
    if (target.map !== this.mapId) return;
    if (target.gate === 'trip') {
      const gate = this.tripGate();
      return { id: 'journey:trip', ...gate, lift: 48, press: () => this.atStoryGate ? this.campGate!.open() : this.walkTo(gate) };
    }
    const id = 'journey:' + step.id;
    const spot = this.eventRoom?.journeySpot(target.spot);
    const npc = target.npc && this.npcs.all.find(n => n.spec.id === target.npc || talkId(n.spec.id) === target.npc);
    const person = spot && step.kind !== 'hand' && step.kind !== 'view' && this.eventRoom?.journeyPerson(step);
    const point = person || spot || (npc ? npc.spec : target);
    const { x, y } = point;
    if (x === undefined || y === undefined) return;
    const here = { x, y };
    const open = () => void this.meetStep(step);
    const beside = ({ x, y }: Tile) => [{ x, y }, { x, y: y+1 }, { x: x+1, y }, { x: x-1, y }, { x, y: y-1 }]
      .find(t => this.world.isWalkable(t.x,t.y) && !this.world.crossingAt(t.x,t.y));
    const foot = spot?.foot ?? beside(here) ?? beside(this.nearDoor(here));
    if (!foot) return;
    return { id, x, y, lift: 46 + this.world.groundLift(x,y), foot,
      press: () => npc ? this.goNpc(npc) : this.walkJourney(foot, open) };
  }



  // ───────── 하던 이야기의 할 일(storyGuide.ts) ─────────
  private storyGuide?: StoryGuide;
  /** 다음 자리. 아직 모르면(방의 답을 받는 중) 없다 */
  private storyPlace?: Press;
  private storySpot?: Spotlight;
  /** 그 자리로 화면을 옮기는 중 */
  private glance?: Phaser.Tweens.Tween;
  private wayBox: TagBox | null = null;
  /** 다음 자리를 마지막으로 누른 화면의 자리와, 거듭 누른 것으로 볼 때까지 */
  private storyTap?: Point & { until: number };

  /** 다른 맵의 다음 일은 출구만 먼저 가리킨다. 길 찾기는 맵이나 목표가 바뀔 때 한 번이다. */
  private storyRoad?: { from: string; to: MapId; line: string; label: string; next?: MapId };
  /** 다른 맵에 있는 다음 일로 가는 단추의 이름 */
  private roadLabel(to: MapId) {
    return josaRo(this.roadName(to)) + ' 가기';
  }

  private roadName(to: MapId) {
    const outside = landmarkMap(to);
    return MAPS[outside !== landmarkMap(this.mapId) && isMapId(outside) ? outside : to].name;
  }

  /** 이야기의 가는 길: 지나는 맵이 닿을 곳(큰 단추의 곳)과 다르면 둘을 차례로 적는다 */
  private journeyRoad(trail: Trail, next: MapId) {
    const { map } = this.goalOf(trail.journey!);
    const to = trail.place ? trail.place.name : isMapId(map) ? this.roadName(map) : '';
    const via = MAPS[next].name;
    return ` · 가는 길: ${via}${to && to !== via ? ` →\u00a0${to}` : ''}`;
  }

  /** 떠날 사람을 만나러 가는 할 일이면 앞의 시간 안내를 뺀 그 말이 단추다 */
  private meetLabel(step: JourneyStep, target: JourneyPlace) {
    return step.kind === 'walk' && target === step.place ? this.stepText(step).replace(/^.*?사이에 /, '') : undefined;
  }

  private showRoad(line: string, text: string, to: MapId, meeting?: string) {
    let road = this.storyRoad;
    if (!road || road.from !== this.mapId || road.to !== to || road.line !== line) {
      const shut = new Set<string>();
      const next = wayTo(this.mapId, [to], shut) ?? (MAPS[to].work ? wayTo(this.mapId, ['labor'], shut) : undefined);
      road = { from: this.mapId, to, line, label: this.roadLabel(to), next: next ?? undefined };
    }
    const exit = road.next && this.trailExitPress(road.next, () => this.aimStory(line));
    if (meeting) {
      road.label = meeting;
      if (road.next) text += ` · 가는 길: ${MAPS[road.next].name}`;
    }
    return this.setStory(text, exit, { line, text }, true, road);
  }

  /** 이야기를 하던 중이면 다음 자리 하나와 할 일 한 줄을 정한다(느낌표를 다시 물을 때마다) */
  private findStory(): Press | undefined {
    this.changingAct = this.passing || !!this.eventRoom?.turning;
    this.storyJob = undefined;
    // 끝난 걸음의 줄과 화살표를 다음 걸음이 올 때까지 남기지 않는다
    if (this.changingAct) return this.setStory('', undefined);
    const following = this.trailFirst;
    const trail = following ? this.trailPlace() : undefined;
    if (trail) return this.setStory(trail.text, trail.place, undefined, trail.rest ?? !this.trail?.walking);
    const room = this.eventRoom;
    const step = this.trail && following ? this.trail.journey : !room?.next() || this.roomStep() ? this.currentStep : undefined;
    if (step) {
      const target = this.goalOf(step);
      const text = this.stepText(step);
      const errand = this.trail && following ? undefined : this.errandOf(step);
      if (errand?.until) return this.setStory(text, undefined, { line: step.line, text }, true);
      const job = errand && this.errandJob(errand);
      if (job) return this.setStory(job.text, this.jobPress(job, () => job.go()), { line: step.line, text }, true);
      if (!(this.trail && following) && target.map !== this.mapId && isMapId(target.map) && !isRunMap(this.mapId)) {
        return this.showRoad(step.line, text, target.map, this.meetLabel(step, target));
      }
      const place = this.stepPress(step, target);
      return this.setStory(text, place, { line: step.line, text });
    }
    const task = storyTaskAt(this.mapId);
    const next = room?.next();
    if (!(this.trail && following) && !next && !isRunMap(this.mapId)) {
      const away = !task && this.nextAct && storyTaskAt(this.mapId, this.nextAct);
      if (away) return this.showRoad(away.line, away.line, away.map);
      const to = task?.map === this.mapId ? task.entry : room?.nextRoom;
      if (task && to && to !== this.mapId && isMapId(to)) {
        return this.showRoad(task.line, task.map === this.mapId ? task.line : task.todo, to);
      }
    }
    let place = next?.press;
    const textForTalk = next?.talk ? '화살표가 가리키는 사람에게 말 걸기' : undefined;
    let text = next?.todo ?? textForTalk ?? task?.todo ?? next?.verb ?? '';
    if (task && !next) {
      if (this.mapId === task.map) {
        text = task.line;
        place = this.doorPress(task.entry);
      } else if (room?.nextRoom) {
        const to = firstRoom(this.mapId, room.nextRoom);
        place = to ? this.doorPress(to) : undefined;
      }
    }
    return this.setStory(text, place, task && { line: task.line, text });
  }

  private setStory(text: string, place: Press | undefined, now?: { line: string; text: string }, rest = false, road?: GameScene['storyRoad']) {
    this.storyRoad = road;
    if (!this.storyGuide && text) this.storyGuide = new StoryGuide(document.getElementById('hud')!, () => this.goStory());
    if (this.storyGuide?.show(text, rest)) {
      this.wayPanelAt = 0;
      guestTasks.tell(now);
    }
    const { x, y } = place?.foot ?? place ?? { x: 0, y: 0 };
    this.storyPlace = place && { ...place, next: { x, y, lift: this.world.groundLift(Math.floor(x), Math.floor(y)) } };
    const key = place && !/^(door|who|job):/.test(place.id) ? `${place.id}:${place.x},${place.y}` : '';
    const guest = this.eventRoom?.waitingGuest;
    const seat = guest ? `${guest.x},${guest.y}` : '';
    if (key !== this.storyKey || seat !== this.guestSeat) {
      this.guestSeat = seat;
      this.storyKey = key;
      this.keepViewClear();
    }
    return this.storyPlace;
  }

  /** 가리는 것을 옅게 해 둔 다음 자리(사람이나 물건). 바뀔 때만 다시 본다 */
  private storyKey = '';
  private guestSeat = '';

  /** 다음 자리의 사람이나 물건을 많이 가리는 그림들 */
  private storyCovers() {
    const covers = new Set<Phaser.GameObjects.Image>();
    const place = this.storyKey ? this.storyPlace : undefined;
    if (place) this.storyOcclusion(place, place.lift, covers);
    const guest = this.eventRoom?.waitingGuest;
    if (guest && (guest.x !== place?.x || guest.y !== place.y)) this.storyOcclusion(guest, guest.lift, covers);
    return covers;
  }

  private storyOcclusion(place: Tile, lift: number, covers?: Set<Phaser.GameObjects.Image>) {
    const own = this.eventArt.get(`${place.x},${place.y}`) ?? [];
    const at = tileCenter(place.x, place.y);
    const h = Math.round(Math.min(lift, 42)) - 8;
    const box = { x: Math.round(at.x) - 7, y: Math.round(at.y) - 2 - h, w: 14, h };
    const depth = Math.max(depthOf(place.x, place.y), ...own.map((image) => image.depth));
    const hidden = new Map<Phaser.GameObjects.Image, number>();
    for (const image of this.viewCovers) {
      if (!image.visible || image.scaleX !== 1 || image.depth <= depth || own.includes(image)) continue;
      const n = this.keepClear.hiddenIn(image, box);
      if (!n) continue;
      const [first] = this.covers.groupOf(image);
      hidden.set(first, (hidden.get(first) ?? 0) + n);
    }
    let pixels = 0;
    for (const [first, n] of hidden) {
      pixels += n;
      if (covers && n > box.w * box.h * STORY_HIDDEN) for (const image of this.covers.groupOf(first)) covers.add(image);
    }
    return pixels / (box.w * box.h);
  }

  /** 다음 자리로 걸어가 그 일을 한다. 갈 길이 없으면 화면이 그 자리로 갔다가 돌아온다 */
  private goStory() {
    if (this.changingAct || this.eventRoom?.turning) return;
    if (this.trailFirst) return this.goTrail();
    if (this.storyRoad) return this.aimStory(this.storyRoad.line);
    if (this.storyJob) return this.runJob(this.storyJob);
    if (!this.storyPlace && this.currentStep) return this.aimStory(this.currentStep.line);
    if (!this.storyPlace && this.nextAct) return this.aimStory(this.nextAct);
    const place = this.storyPlace;
    if (!place || this.turnMotion.busy || this.traveling || this.transit.locked || this.doorPass) return;
    this.endGlance();
    this.pressPlace(place);
    this.glanceUnless(place.foot ?? place, place);
  }

  /** 그 자리에 닿는 길이 없었으면 비춰 보인다 */
  private glanceUnless(goal: Tile, place: Tile & { lift: number }) {
    const end = this.routeGoal ?? this.me.tile;
    if (this.npcGoal && inTalkRange(this.npcGoal.spec, end)) return;
    if (this.road || Math.max(Math.abs(end.x - goal.x), Math.abs(end.y - goal.y)) < 2) return;
    this.clearRoute();
    this.lookAt(place);
  }

  private lookAt(place: Tile & { lift: number }) {
    if (this.glance || this.turnMotion.busy || this.traveling || this.transit.locked || this.doorPass) return;
    const cam = this.cameras.main;
    const at = tileCenter(place.x, place.y);
    const y = at.y - place.lift / 2;
    const hw = cam.width / 2;
    const hh = cam.height / 2;
    const goal = { x: cam.clampX(at.x - hw) + hw, y: cam.clampY(y - hh) + hh };
    const far = Math.hypot(goal.x - cam.midPoint.x, goal.y - cam.midPoint.y);
    const ms = far < 1 ? 1 : Math.min(700, 260 + far * 0.7);
    this.turnHold = null;
    this.turnFocus.x = cam.midPoint.x;
    this.turnFocus.y = cam.midPoint.y;
    cam.startFollow(this.turnFocus, true);
    this.time.delayedCall(ms * 0.6, () => this.glance && (this.storySpot ??= new Spotlight(this)).show(at.x, y, 800));
    this.glance = this.tweens.add({ targets: this.turnFocus, ...goal, duration: ms, ease: 'Sine.easeInOut', completeDelay: 1150, onComplete: () => this.endGlance() });
  }

  /** 보던 자리에서 내게로 돌아온다(easeTurnCamera가 부드럽게 옮긴다) */
  private endGlance() {
    if (!this.glance) return;
    this.glance.remove();
    this.glance = undefined;
    this.storySpot?.clear();
    this.turnHold = { x: this.me.focus.x, y: this.me.focus.y, moved: true };
  }

  /** 퀘스트 목록의 이야기 줄을 눌렀다: 다음 자리까지 걸어간다. 다른 맵이면 넘어가며 이어 걷는다 */
  private aimStory(line: string) {
    const journey = guestTasks.journeys.find(s => s.line === line);
    if (journey) {
      this.journey = journey.id;
      if (isRunMap(this.mapId)) {
        if (destination(journey, this.escort).gate !== 'trip') this.askHillReturn(line);
        return;
      }
      void this.eventRoom?.showJourney();
      return this.startTrail({ key: line, name: this.stepText(journey), journey, place: this.errandOf(journey)?.place });
    }
    const task = readTask(line);
    if (task) this.startTrail({ key: line, name: line.slice(0, line.indexOf(' · ')), task });
  }

  /** 퀘스트 목록의 부탁을 눌렀다: 찾아갈 사람에게 가 말을 걸거나, 아직 안 한 첫째 일을 하는 곳까지 간다. 다른 맵이면 넘어가며 이어 걷는다 */
  private aimQuest(quest: Quest, walk = true) {
    const { id: key, next, cast } = quest;
    if (quest.ready) return this.startTrail({ key, name: cast[next], who: next }, walk);
    const place = this.errandOf(quest)?.place ?? questPlace(quest, this.economy);
    if (place) this.startTrail({ key, name: place.name, place }, walk);
  }

  // ───────── 지금 가는 일(questTrail.ts) ─────────
  private trail?: Trail;

  private startTrail(goal: Pick<Trail, 'key' | 'name' | 'who' | 'task' | 'place' | 'journey'>, walk = true) {
    if (this.traveling || isRunMap(this.mapId)) return;
    this.storyRoad = undefined;
    this.trail = { ...goal, walking: false, map: '', passed: new Set(), shut: new Set(), absent: '', retryAt: 0, tries: 0, from: '' };
    if (walk) this.goTrail();
    else this.markJobTile();
    this.tellTrail();
  }

  /** 이야기의 방에 들어와 있으면 멈춰 둔 길보다 그 방의 다음 일이 먼저다. 그 방에 할 일이 없으면 가던 길이 이어진다 */
  private get trailFirst() {
    const { trail, eventRoom } = this;
    if (!trail) return false;
    if (trail.walking || this.trailStory || !eventRoom) return true;
    return !eventRoom.next() && (!!trail.journey || !this.roomStep() && !storyTaskAt(this.mapId));
  }

  /** 누른 다음 자리까지 걷는 중(가던 길이 끝난 마지막 토막) */
  private storyWalk = false;

  /** 하던 이야기나 부탁의 자리로 저절로 걷는 중이다: 그동안 큰 단추는 그 길의 것이고, 눌러도 멈추지 않는다 */
  private get storyWalking() {
    return !!this.trail?.walking || (this.storyWalk && (this.route.length > 0 || this.me.moving));
  }

  /** 가는 길의 한 줄과 퀘스트 목록을 지금 모습(걷는 중, 멈춤, 없음)에 맞춘다 */
  private tellTrail() {
    going.tell(this.trail);
    this.pressMarks?.soon();
  }

  /** 이어서 걷는다. 탈것이나 낚시처럼 걷지 못하는 동안에는 화살표와 한 줄만 둔다 */
  private goTrail() {
    const { trail } = this;
    if (!trail || trail.walking) return;
    if (this.traveling || this.transit.locked || this.fishing.locked || !this.canAct) return;
    this.endGlance();
    this.syncTrail(trail);
    const job = this.trailJob();
    if (job) {
      this.runJob(job);
      return this.tellTrail();
    }
    const errand = this.trailErrand(trail);
    if (errand?.until && errand.place?.map === this.mapId) return void this.hud.toast(waitLine(errand));
    if (!errand && this.gatheredQuest(trail)) return void quests.load();
    this.dropGoals();
    const start = () => {
      trail.walking = trail.begun = true;
      trail.map = '';
      trail.passed.clear();
      trail.shut.clear();
      trail.tries = trail.retryAt = 0;
      trail.from = trail.absent = '';
    };
    // 광산에서는 나가야 다른 곳으로 간다: 나갈지 묻고, 나간 자리에서 이어 걷는다
    if (this.mine.inside) {
      this.mine.askLeave(() => {
        if (this.trail !== trail) return;
        start();
        trail.next = 'quarry';
      });
      return;
    }
    start();
    if (!this.turnMotion.busy && !this.doorPass) this.walkTrail();
    this.tellTrail();
  }

  /** 플레이어가 스스로 움직였다: 저절로 걷기만 멈춘다 */
  private restTrail() {
    this.mine.rest();
    if (!this.trail?.walking) return;
    this.trail.walking = false;
    this.clearRoute();
    this.doorGoal = this.npcGoal = this.residentGoal = null;
    this.tellTrail();
  }

  /** 한 토막을 다 왔다: 다음 것은 누르면 시작한다 */
  private pauseTrail(trail: Trail) {
    this.restTrail();
    trail.begun = false;
    this.markJobTile();
    this.tellTrail();
  }

  private endTrail(who?: string) {
    if (!this.trail || (who && this.trail.who !== who)) return;
    this.trail = undefined;
    this.storyPlace = undefined;
    this.tellTrail();
  }

  /** 그 일이 끝났으면 가던 길도 끝난다 */
  private checkTrail() {
    const { key, who, task, place, journey } = this.trail ?? {};
    this.pressMarks?.soon();
    if (journey) return;
    if (place) {
      const quest = quests.book?.active.find((q) => q.id === key);
      const now = quest && questPlace(quest, this.economy);
      if (!now) this.endTrail();
      else if (this.errandOf(quest)) this.syncTrail(this.trail!);
      else if (now.name !== place.name) this.endTrail();
    } else if (who ? !quests.book?.marks[who] : task && !guestTasks.lines.includes(task.line)) this.endTrail();
  }

  /** 찾아가는 이야기의 랜드마크 안이거나 그 건물이 선 맵 */
  private get trailStory() {
    if (this.trail?.journey) return !this.trail.place && this.goalOf(this.trail.journey).map === this.mapId;
    const map = this.trail?.task?.map;
    return !!map && landmarkMap(this.mapId) === map;
  }

  private trailPerson() {
    const who = this.trail?.desk ? 'labor' : this.trail?.who;
    if (!who) return undefined;
    const npc = this.npcs.all.find((n) => talkId(n.spec.id) === who);
    const resident = npc ? undefined : this.residents.all.find((r) => r.spec?.id === who);
    return npc ? { npc, at: { x: npc.spec.x, y: npc.spec.y } } : resident && { resident, at: this.residents.tileOf(resident) };
  }

  /** 그 사람이 지금 있을 맵들. 가끔만 들르는 맵(대화를 받는 곳)보다 늘 서 있는 맵이 먼저고, 와서 기다려도 없던 맵은 뺀다 */
  private personMaps({ who, absent }: Trail) {
    const now = this.serverNow();
    const maps = (quests.book?.marks[who!] ?? []).filter((map) => personPin(who!, map, now) && map !== absent);
    const stands = maps.filter((map) => npcsOf(map as MapId).some((npc) => talkId(npc.id) === who));
    return stands.length ? stands : maps;
  }

  /** 맵이 바뀌었거나 다시 눌렀을 때 한 번 다음 맵을 찾는다. 길이 없으면 가던 길을 끝내고 false */
  private findTrail(trail: Trail) {
    if (trail.map === this.mapId) return true;
    if (trail.map) trail.shut.clear();
    trail.map = this.mapId;
    trail.retryAt = 0;
    if (trail.walking) trail.passed.add(this.mapId);
    const way = (maps: readonly string[]) => wayTo(this.mapId, maps, trail.shut);
    trail.desk = false;
    let next: MapId | null | undefined = null;
    const target = trail.journey && this.goalOf(trail.journey);
    const place = trail.place ?? (target && isMapId(target.map) ? { map: target.map, work: MAPS[target.map].work } : undefined);
    if (place) {
      next = way([place.map]);
      if (next === undefined && place.work) {
        next = way(['labor']);
        trail.desk = next === null;
      }
    } else if (!this.trailStory && !this.trailPerson()) next = way(trail.task ? [trail.task.map] : this.personMaps(trail));
    if (next === undefined && this.mine.inside) next = 'quarry';
    if (next === undefined || (next && trail.walking && trail.passed.has(next))) {
      this.loseTrail(trail);
      return false;
    }
    trail.next = next ?? undefined;
    return true;
  }

  /** 걸어서 갈 길이 없다: 저절로 걷던 중이면 지도에서 짚는다 */
  private loseTrail({ who, name, task, place, walking }: Trail) {
    this.endTrail();
    this.clearRoute();
    if (!walking) return;
    if (place) return void this.hud.toast(name, '여기서는 걸어갈 수 없습니다');
    const now = this.serverNow();
    const pin = task ?? (quests.book?.marks[who!] ?? []).map((map) => personPin(who!, map, now)).find((spot) => spot);
    if (!pin) return void this.hud.toast(name, '지금은 찾을 수 없습니다');
    this.worldSeen = '';
    this.worldMap.show(this.worldState(), pin);
  }

  /** 가는 길의 한 줄과 화살표가 설 자리. 이야기의 랜드마크에 닿았으면 그 뒤는 이야기가 안내한다 */
  private trailPlace(): { text: string; place?: Press; rest?: boolean } | undefined {
    const { trail } = this;
    if (trail) this.syncTrail(trail);
    if (!trail || !this.findTrail(trail) || this.trailStory) return undefined;
    const job = trail.walking ? undefined : this.trailJob();
    if (job) return { text: job.text, rest: !job.busy, place: this.jobPress(job, () => this.goTrail()) };
    const errand = this.trailErrand(trail);
    if (errand?.until && !trail.walking) return { text: waitLine(errand), rest: true };
    const full = errand || trail.walking ? undefined : this.gatheredQuest(trail);
    if (full) return { text: `${full.cast[full.next]}에게 가기`, rest: true };
    const { name, who, next, place, walking } = trail;
    const to = who ? `${name}에게` : place ? name : josaRo(name);
    const press = () => this.goTrail();
    const ripe = errand && !walking && !this.farm ? cropLine(errand) : undefined;
    if (!next) {
      const person = this.trailPerson()?.at;
      const gate = !person && place?.trip ? this.tripGate() : undefined;
      const at = person ?? gate;
      const text = trail.journey ? this.stepText(trail.journey) : ripe ?? (errand?.of ? needLine(errand) : walking ? `${to} 가는 길` : this.restText(trail));
      return { text, place: at && { id: `who:${who ?? name}`, ...at, lift: this.world.groundLift(at.x, at.y) + (person ? HEAD_HEIGHT + 22 : 48), press } };
    }
    const by = next === place?.map ? '' : ` · 가는 길: ${MAPS[next].name}`;
    const text = trail.journey ? this.stepText(trail.journey) + (by && this.journeyRoad(trail, next)) : ripe ?? (errand?.of ? needLine(errand) + by : walking ? `${to} 가는 길${by && `: ${MAPS[next].name}`}` : this.restText(trail));
    return { text, place: this.trailExitPress(next, press) };
  }

  private trailExitPress(next: MapId, press: () => void): Press | undefined {
    const exits = this.world.portals.filter((p) => !p.door && trailExit(p) === next);
    const ring = exits.find((p) => p.light) ?? exits[0];
    const door = ring ? undefined : this.doorPress(next);
    return ring ? { id: `door:${next}`, x: ring.x, y: ring.y, lift: this.world.groundLift(ring.x, ring.y) + 48, press } : door && { ...door, press };
  }

  /** 멈춰 있는 동안의 한 줄: 누르면 이어서 간다 */
  private restText({ name, who, begun }: Trail) {
    const to = who ? `${name}에게` : josaRo(name);
    return begun ? `${to} · 이어서 가기` : `${to} 가기`;
  }

  /** 원정을 여는 돌문 앞. 원정이 꺼져 있으면 길 끝의 '모험하기' 앞 */
  private tripGate(): Tile {
    return this.campGate?.world === this.world ? { x: 53, y: 49 } : ADVENTURE_GATE.landing;
  }

  /**
   * 부탁의 물건을 구하는 맵에 와 있으면 가장 가까운 일감 자리와 그 일. 다 모을 때까지 위쪽 한 줄과 화살표가 남는다
   * (2026-12-31, 채집장에 와서 무엇을 할지 안 보인다는 보고). busy는 그리로 걷거나 일하는 중
   */
  private trailJob(): Job | undefined {
    const errand = this.trail && this.trailErrand(this.trail);
    return errand && this.errandJob(errand);
  }

  /** 지금 서 있는 맵에서 그 일을 하는 자리와 단추. 그 맵이 아니거나 기다리는 일이면 없다 */
  private errandJob(errand: Errand): Job | undefined {
    const { kind, place, wants: [want], of } = errand;
    if (!want || !place || place.map !== this.mapId || errand.until) return undefined;
    const count = kind === 'crop' && of ? `${of} 재료` : `${of ? `${of} 재료 · ` : ''}${want.label} ${want.have}/${want.count}`;
    if (kind === 'ore') return this.oreJob(want);
    if (kind === 'crop') return this.farmJob(errand, errand.wants.length > 1 && !of ? '' : `${count} · `);
    if (kind === 'cook') return this.cookJob(errand, count);
    const { tile } = this.me;
    const far = (spot: Tile) => Math.hypot(spot.x - tile.x, spot.y - tile.y);
    if (kind === 'fish') {
      const to = this.fishing.nearest();
      const { busy } = this.fishing;
      return to && { text: busy ? count : `${count} · 물가에서 낚시하기`, button: '낚시하기', spot: to.target, lift: 14, busy, go: () => this.fishing.go(to) };
    }
    const { spots } = this.world.map;
    if (kind !== 'stash' || !place.work || !spots.length) return undefined;
    const spot = this.workSpot ?? this.workGoal ?? this.world.spotNear(tile) ?? spots.reduce((a, b) => (far(b) < far(a) ? b : a));
    const busy = this.workStartedAt !== null || this.workGoal !== null;
    return { text: busy ? count : `${count} · ${JOB_WORDS[this.mapId] ?? '일하기'}`, button: WORK_HINTS[this.mapId] ?? '채집하기', spot, lift: this.spotTop(spot), busy, go: () => this.workAt(spot) };
  }

  /** 광석: 채석장에서는 광산 입구로, 광산 안에서는 광맥이나 아래층으로(mine.ts job) */
  private oreJob({ id, label, count, have }: Want): Job | undefined {
    if (this.mine.inside) {
      const job = this.mine.job({ id, label, count });
      return job && { ...job, first: true };
    }
    const [door] = this.mine.presses();
    if (!door) return undefined;
    return { text: `${label} ${have}/${count} · 광산 들어가기`, button: '광산 들어가기', spot: door, lift: door.lift, busy: false, first: true, go: door.press };
  }

  /** 농장: 거두기, 심기, 씨앗과 땅 사기 가운데 지금 할 것 */
  private farmJob(errand: Errand, count: string): Job | undefined {
    const { farm } = errand;
    const words = farmWords(errand);
    if (!farm || !words || !this.farm) return undefined;
    const text = count + words.verb;
    const { button } = words;
    const { tile } = this.me;
    const busy = !!this.journeyGoal;
    const far = (spot: Tile) => Math.hypot(spot.x - tile.x, spot.y - tile.y);
    if ('plots' in farm) {
      const plot = farm.plots.reduce((a, b) => (far(b) < far(a) ? b : a));
      const act = () => {
        const now = this.farm?.at(plot.x, plot.y);
        if (!now || !this.canAct) return;
        if (farm.act === 'plant') this.plantSeed(now, farm.crop);
        else this.harvestPlot(now, null);
      };
      return { text, button, spot: plot, lift: 26, busy, first: true, go: () => (far(plot) < 1.5 ? act() : this.walkJourney(plot, act)) };
    }
    // 씨앗과 땅은 밭 앞의 사람이 판다
    const npc = this.npcs.all.find(({ spec }) => spec.opens === 'coop');
    if (!npc) return undefined;
    const { x, y } = npc.spec;
    const stands: Tile[] = [];
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (inTalkRange(npc.spec, { x: x + dx, y: y + dy }) && this.world.isWalkable(x + dx, y + dy) && !this.world.crossingAt(x + dx, y + dy)) stands.push({ x: x + dx, y: y + dy });
    const open = () => {
      if (!this.canAct) return;
      this.openNpcWindow('coop', npc);
      if (farm.act === 'seed') this.coop.want(farm.crops);
      else if (farm.act === 'land') void this.coop.openLandMap(farm.cells);
    };
    const go = () => {
      if (inTalkRange(npc.spec, tile) || !stands.length) open();
      else this.walkJourney(stands.reduce((a, b) => (far(b) < far(a) ? b : a)), open);
    };
    return { text, button, spot: { x, y }, lift: HEAD_HEIGHT + 22, busy, first: true, go };
  }

  /** 주방과 모닥불: 그 설비 앞에서 그 음식이 골라진 창을 열거나, 다 된 것을 꺼낸다 */
  private cookJob({ cook }: Errand, count: string): Job | undefined {
    const place = this.mapId === 'kitchen' ? 'kitchen' : 'campfire';
    if (!cook || !this.cookWindow) return undefined;
    const station = cookBook.foods.find(({ id }) => id === cook.food)?.station;
    const [x, y, , bottom] = cookSpot(this.mapId, station) ?? KITCHEN_STATIONS[2];
    const foot = { x, y: bottom + 1 };
    const take = cook.act === 'take';
    const verb = place === 'campfire' ? '굽기' : '만들기';
    const act = () => {
      if (!this.canAct || !cookPlaceAt(this.mapId, this.me.tile.x, this.me.tile.y)) return;
      const saved = this.session.flush();
      if (!take) return void this.cookWindow!.open(place, cook.food, cook.amount);
      void saved.then(() => cookBook.take(place)).then((error) => {
        if (error) this.cookWindow?.open(place, cook.food);
        else this.hud.toast(`${cook.name} ${cook.amount}개를 꺼냈습니다`);
      });
    };
    return {
      text: take ? `${cook.name} ${cook.amount}개 · 다 됐습니다` : `${count} · ${cook.amount}개 ${verb}`,
      button: take ? '꺼내기' : verb, spot: { x, y }, lift: 42, busy: !!this.journeyGoal, first: true, go: () => this.walkJourney(foot, act),
    };
  }

  /** 화살표가 설 자리. 일하는 중이거나 자리가 없는 일(나가기)이면 없다 */
  private jobPress(job: Job, press: () => void): Press | undefined {
    this.storyJob = job;
    this.markJobTile();
    const { spot, lift, busy } = job;
    if (busy || !spot) return undefined;
    return { id: `job:${spot.x},${spot.y}`, x: spot.x, y: spot.y, lift: this.world.groundLift(Math.floor(spot.x), Math.floor(spot.y)) + lift, press };
  }

  private runJob(job: Job) {
    if (job.busy || this.traveling || this.turnMotion.busy) return;
    this.dropGoals();
    if (this.seated) this.standUp();
    job.go();
    this.pressMarks?.soon();
  }

  /** 지금 이 맵에서 하는 일(findStory가 정한다) */
  private storyJob?: Job;
  /** 그 일이나 말을 하던 칸. 다 하고 그대로 서 있으면 불이나 옆 사람보다 다음 갈 곳이 먼저다 */
  private jobTile = '';
  private markJobTile() {
    this.jobTile = `${this.mapId}:${this.me.tile.x},${this.me.tile.y}`;
  }

  /** 가진 것이 바뀔 때마다 는다. 이 수와 맵이 같으면 할 일을 다시 고르지 않는다 */
  private stockSeq = 0;
  private errandSeen?: { of: object; map: string; seq: number; farm: number; until: number; errand?: Errand };
  /** 농장 밖에서도 아는 내 밭. 아직 모르면 null */
  private myPlots: Plot[] | null = null;
  private plotsAsked = false;

  private stockChanged() {
    this.stockSeq++;
    guestTasks.dispatchEvent(new Event('count'));
    this.pressMarks?.soon();
  }

  /** 그 이야기나 부탁에서 지금 할 일 하나(errand.ts). 구해 올 것이 없으면 없다 */
  private errandOf(of: JourneyStep | Quest): Errand | undefined {
    if (of === this.escort || of.ready || !of.goals.length) return undefined;
    const now = Date.now();
    const farm = this.farm?.version ?? -1;
    const seen = this.errandSeen;
    if (seen && seen.of === of && seen.map === this.mapId && seen.seq === this.stockSeq && seen.farm === farm && now < seen.until) return seen.errand;
    if (farm > 0) this.myPlots = this.farm!.all.filter(({ owner }) => owner === this.session.profile.id);
    const list = errandsOf(of.goals, this.errandStock(), this.mine.inside, now);
    if (!this.myPlots && !this.farm && !this.plotsAsked && list.some(({ kind }) => kind === 'crop')) {
      this.plotsAsked = true;
      void this.session.readFarm().then((plots) => {
        this.plotsAsked = false;
        if (!plots) return;
        this.myPlots ??= plots.filter(({ owner }) => owner === this.session.profile.id);
        this.stockChanged();
      });
    }
    const errand = pickErrand(list, this.mapId, this.trail?.kept);
    this.mine.wanted = list.find(({ kind }) => kind === 'ore')?.wants[0].id ?? null;
    const until = Math.min(now + 30_000, ...list.flatMap((each) => each.until ?? []));
    this.errandSeen = { of, map: this.mapId, seq: this.stockSeq, farm, until, errand };
    return errand;
  }

  private errandStock(): Stock {
    return {
      economy: this.economy,
      ore: (id) => this.mine.oreCount(id),
      plots: this.myPlots,
      blocked: ({ x, y }) => !!this.farm && !!this.world.heightAt(x, y),
    };
  }

  /** 다 모은 부탁: 서버의 목록이 올 때까지(1초쯤) 물건을 구하는 곳 대신 건넬 사람을 말한다 */
  private gatheredQuest({ key, journey, place }: Trail) {
    const quest = journey || !place ? undefined : quests.book?.active.find((q) => q.id === key);
    return quest && !quest.ready && quest.cast[quest.next] && gathered(quest.goals, this.errandStock()) ? quest : undefined;
  }

  private trailErrand({ key, journey, place }: Trail) {
    if (journey) return this.errandOf(journey);
    const quest = place && quests.book?.active.find((q) => q.id === key);
    return quest && this.errandOf(quest);
  }

  /** 가던 길의 곳을 지금 할 일에 맞춘다: 재료를 다 모았으면 불 앞으로, 씨앗이 떨어졌으면 농장으로 */
  private syncTrail(trail: Trail) {
    const errand = this.trailErrand(trail);
    if (!errand && !trail.journey) return;
    const place = errand?.place;
    trail.kept = errand && errandKey(errand);
    if (place?.map === trail.place?.map && place?.name === trail.place?.name) return;
    trail.place = place;
    trail.map = '';
    if (!trail.walking) trail.begun = false;
    if (!trail.journey) trail.name = place!.name;
  }

  /** 이야기의 그 걸음에서 지금 가는 곳 */
  private goalOf(step: JourneyStep): JourneyPlace {
    const errand = this.errandOf(step);
    return errand?.place ? { map: errand.place.map } : errand?.target ?? destination(step, this.escort);
  }

  /** 자원 칸 바닥에서 그 그림의 맨 위까지. 키 큰 나무는 그림의 중간쯤이다 */
  private spotTop({ x, y }: Tile) {
    const image = this.spotImages.get(`${x},${y}`);
    return image ? Math.max(14, Math.min(72, tileCenter(x, y).y - (image.y - image.displayOriginY))) : 30;
  }

  /** 부탁의 곳에 닿았다: 일감 자리가 있으면 그 안내로 바뀌고, 없으면 무엇을 하러 왔는지 한 줄 보이고 끝난다 */
  private reachPlace(trail: Trail) {
    const { key, name } = trail;
    if (this.trailJob() || this.trailErrand(trail)?.until) return this.pauseTrail(trail);
    this.endTrail();
    const quest = quests.book?.active.find((q) => q.id === key);
    if (quest) this.hud.toast(name, todoLine(quest));
  }

  /** 저절로 걷는 한 토막: 이 맵의 나가는 곳이나 그 사람, 이야기의 다음 자리까지. 멈춰 있을 때만 부른다 */
  private walkTrail() {
    const trail = this.trail!;
    const now = performance.now();
    if (now < trail.retryAt) return;
    this.syncTrail(trail);
    if (!this.findTrail(trail)) return;
    trail.retryAt = now + TRAIL_RETRY_MS;
    if (this.seated) this.standUp();
    const { x, y } = this.me.tile;
    const from = `${this.mapId}:${x},${y}`;
    trail.tries = trail.from === from ? trail.tries + 1 : 0;
    trail.from = from;
    const trip = trail.journey && this.goalOf(trail.journey).gate === 'trip';
    if (this.trailStory && !trip) return this.walkStory(trail);
    const person = trail.next ? undefined : this.trailPerson();
    if (person) {
      const { npc, resident, at } = person;
      if (npc) this.goNpc(npc);
      else this.goResident(resident!);
      const end = this.routeGoal ?? this.me.tile;
      if (npc ? inTalkRange(npc.spec, end) : this.residents.inRange(resident!, end)) return;
      if (trail.tries < TRAIL_TRIES) return;
      this.restTrail();
      return this.lookAt({ ...at, lift: HEAD_HEIGHT });
    }
    if ((trail.place || trip) && !trail.desk && !trail.next) {
      if (!trip && !trail.place?.trip) return this.reachPlace(trail);
      // 야영지가 서는 중이면 돌문이 설 때까지 조금 기다린다
      if (this.campComing && this.campGate?.world !== this.world && trail.tries < TRAIL_TRIES) return;
      const gate = this.tripGate();
      if (x === gate.x && y === gate.y) return this.reachPlace(trail);
      if (trail.tries >= TRAIL_TRIES * 2) return this.restTrail();
      return this.walkTo(gate);
    }
    if (!trail.next) {
      // 그 사람이 아직 그려지지 않았거나 다른 맵으로 갔다
      if (trail.tries < TRAIL_WAITS) return;
      trail.absent = this.mapId;
      trail.map = trail.from = '';
      return;
    }
    if (trail.tries >= TRAIL_TRIES) return this.restTrail();
    while (trail.next && !this.walkOut(trail.next)) {
      trail.shut.add(shutKey(this.mapId, trail.next));
      trail.map = '';
      if (!this.findTrail(trail)) return;
    }
  }

  /** 이야기의 랜드마크에서: 문이면 들어가 이어 걷고, 사람이나 물건이면 거기까지다 */
  private walkStory(trail: Trail) {
    const place = this.findStory();
    if (!place) {
      if (trail.journey && !this.goalOf(trail.journey).spot) return this.endTrail();
      if (trail.tries >= TRAIL_WAITS * 2) this.restTrail();
      return;
    }
    if (!place.id.startsWith('door:')) this.endTrail();
    else if (trail.tries >= TRAIL_TRIES) this.restTrail();
    this.pressPlace(place);
    this.glanceUnless(place.foot ?? place, place);
  }

  /** 그 맵으로 나가는 문이나 길 끝까지 걸어가 넘어간다. 가까운 것부터 보고, 닿는 것이 없으면 false */
  private walkOut(to: MapId) {
    const me = this.me.tile;
    const spot = (p: Portal) => (p.door ? p.landing : p);
    const far = (p: Portal) => Math.hypot(spot(p).x - me.x, spot(p).y - me.y);
    const exits = this.world.portals.filter((p) => trailExit(p) === to && (!p.door || this.doorOf(p))).sort((a, b) => far(a) - far(b));
    for (const portal of exits) {
      const goal = spot(portal);
      if (goal.x === me.x && goal.y === me.y) {
        if (portal.door) this.startDoorPass(portal);
        else this.travel(to, undefined, portal.arrive, portal.edge === true);
        return true;
      }
      this.walkTo(goal);
      if (this.routeGoal?.x !== goal.x || this.routeGoal.y !== goal.y) continue;
      if (portal.door) this.doorGoal = portal;
      return true;
    }
    this.clearRoute();
    return false;
  }

  /** 다음 자리가 화면 밖이면 나에게서 그곳으로 그은 줄이 화면 가장자리와 만나는 곳에 화살표를 둔다. 단추를 만나면 줄을 따라 안으로 당긴다 */
  private placeStoryWay(view: { x: number; y: number }) {
    const place = this.storyPlace;
    if (!this.storyGuide || !place || this.glance) {
      if (this.wayBox) this.storyGuide?.point((this.wayBox = null));
      return;
    }
    const { width, height, zoom } = this.cameras.main;
    const spot = tileCenter(place.x, place.y);
    const x = (spot.x - view.x) * zoom;
    const y = (spot.y - view.y) * zoom;
    this.measurePanels();
    // 자리 위의 화살표가 선 곳(위가 잘리거나 큰 단추에 덮이면 바닥까지 내려와 선다)
    const top = this.pressMarks?.stand(x, y - place.lift * zoom, y) ?? y;
    // 작은 지도나 퀘스트 목록에 덮인 자리는 화면 밖과 같다
    const covered = this.wayPanels.some((o) => Math.abs(o.x - x) < o.w / 2 && top > o.y - o.h && top - 20 < o.y);
    if (x > 16 && x < width - 16 && top > 40 && top < height - 10 && !covered) {
      if (this.wayBox) this.storyGuide.point((this.wayBox = null));
      return;
    }
    const { sprite } = this.me;
    const me = { x: (sprite.x - view.x) * zoom, y: (sprite.y - HEAD_HEIGHT / 2 - view.y) * zoom };
    const size = { w: STORY_WAY, h: STORY_WAY };
    const free = (px: number, py: number) => !this.wayPanels.some((o) => Math.abs(o.x - px) < (o.w + size.w) / 2 && py > o.y - o.h && py - size.h < o.y);
    let at = this.edgeSpot(me, { x, y }, size, free);
    // 줄 위에 빈자리가 없거나 내 몸에 붙으면 가장자리에서 위아래로 비켜 선다
    if (!free(at.x, at.y) || Math.hypot(at.x - me.x, at.y - size.h / 2 - me.y) < 64) {
      const edge = this.edgeSpot(me, { x, y }, size, () => true);
      for (let d = 0; d < height; d += 6) {
        const py = [edge.y + d, edge.y - d].find((v) => v >= WAY_EDGE + size.h && v <= height - WAY_EDGE && free(edge.x, v));
        if (py === undefined) continue;
        at = { x: edge.x, y: py };
        break;
      }
    }
    this.wayBox = { x: at.x, y: at.y, ...size };
    this.storyGuide.point({ x: at.x, y: at.y - size.h / 2, angle: Math.atan2(y - me.y, x - me.x) });
  }

  /** me에서 to로 그은 줄이 화면 가장자리와 만나는 곳(네모의 아래 끝 가운데). 막히면 줄을 따라 안으로 당긴다 */
  private edgeSpot(me: Point, to: Point, { w, h }: { w: number; h: number }, free: (x: number, y: number) => boolean) {
    const { width, height } = this.cameras.main;
    const dx = to.x - me.x;
    const dy = to.y - me.y;
    const length = Math.max(1, Math.hypot(dx, dy));
    const toX = dx > 0 ? (width - WAY_EDGE - w / 2 - me.x) / dx : dx < 0 ? (WAY_EDGE + w / 2 - me.x) / dx : 1;
    const toY = dy > 0 ? (height - WAY_EDGE - me.y) / dy : dy < 0 ? (WAY_EDGE + h - me.y) / dy : 1;
    const edge = Math.max(0, Math.min(1, toX, toY));
    let k = edge;
    while (k > 0 && !free(me.x + dx * k, me.y + dy * k)) k -= 6 / length;
    if (k <= 0) k = edge;
    return { x: me.x + dx * k, y: me.y + dy * k };
  }

  private measurePanels() {
    const now = performance.now();
    if (now < this.wayPanelAt) return;
    this.wayPanelAt = now + WAY_PANEL_MS;
    this.wayPanels = this.tags.panels();
    if (this.storyGuide && this.pressMarks) this.pressMarks.avoid(this.storyGuide.bottom, this.groundUi.hintBox);
  }

  private eventPair(id: string, stand: Tile) {
    const mate = this.mates.mine(this.session.profile.id)[0];
    if (!mate) return;
    this.stopWork();
    this.clearRoute();
    this.keys.releaseDirections();
    const home = { ...this.me.tile };
    const lie = id === 'wreck_cabin';
    const spots = CITY_ROOMS[id].spots!;
    const seatIds: Record<string,string> = { wreck_cabin:'hammock', sky_dome:'seat', lm_armory:'rest', lm_camp:'campseat' };
    const seat = spots.find(s => s.id === seatIds[id]);
    const groupIds: Record<string,string> = {
      lm_lens: 'beacon', lm_worldtree: 'seed', lm_oldtemple: 'dig',
      lm_skyfalls: 'fountain', lm_resonance: 'spire', lm_sandwell: 'well',
    };
    const group = spots.find(s => s.id === groupIds[id]);
    const chairs = (id==='lm_dining' || id==='lm_bonevale') ? CITY_ROOMS[id].furniture
      ?.filter(([name])=>name.startsWith('rd_chair_'))
      .map(([,x,y])=>({ x:x+ROOM_AT, y:y+ROOM_AT }))
      .sort((a,b)=>Math.hypot(a.x-stand.x,a.y-stand.y)-Math.hypot(b.x-stand.x,b.y-stand.y)) : undefined;
    const grove = id === 'lm_worldtree' && group ? { x: group.stand[0]+ROOM_AT-3, y: group.stand[1]+ROOM_AT } : undefined;
    const first = chairs?.[0] ?? (grove && this.world.isWalkable(grove.x,grove.y) ? grove : seat ? { x: seat.x + ROOM_AT, y: seat.y + ROOM_AT } :
      group ? { x: group.stand[0] + ROOM_AT, y: group.stand[1] + ROOM_AT } : stand);
    const second = chairs?.[1] ?? (lie ? { x: first.x, y: first.y + 4 } :
      seat ? { x: first.x + (id === 'lm_armory' ? 1 : -1), y: first.y } :
      (grove ? [[0,1],[0,-1],[-1,0],[1,0]] : [[1,0],[-1,0],[0,1],[0,-1]])
        .map(([dx,dy]) => ({x:first.x+dx,y:first.y+dy})).find(p => this.world.isWalkable(p.x,p.y)));
    if (!second) return;
    const pose = (avatar: Avatar) => {
      if (seat || chairs?.length === 2 || id === 'lm_dining') this.applyPose(avatar, lie ? 'lie' : 'sit');
      else {
        const other = avatar === this.me ? second : first;
        avatar.face(other.x - avatar.tile.x,other.y - avatar.tile.y);
      }
    };
    this.me.teleport(first);
    pose(this.me);
    mate.park(second, pose);
    const camera = this.cameras.main, zoom = camera.zoom;
    const side = [[-1,1],[1,-1],[-1,0],[1,0],[0,1],[0,-1],[-1,-1],[1,1]]
      .map(([dx,dy]) => ({x:first.x+dx,y:first.y+dy}))
      .filter(p => this.petWalkable(p.x,p.y) && (p.x!==second.x || p.y!==second.y))
      .sort((a,b) => {
        const room = (t: Tile) => Math.min(...[first,second].map(p => Math.abs(tileCenter(t.x,t.y).x-tileCenter(p.x,p.y).x)));
        return room(b)-room(a);
      })[0];
    if (side) this.me.pet?.standAside(side);
    const show = this.covers.revealPair(this.me.sprite,mate.avatar.sprite);
    this.range.setVisible(false);
    this.marker.setVisible(false);
    this.ghost.setVisible(false);
    const a=tileCenter(first.x,first.y), b=tileCenter(second.x,second.y);
    camera.setFollowOffset((a.x-b.x)/2,(a.y-b.y)/2+10);
    const approach = this.tweens.add({targets:camera,zoom:Math.min(5,Math.max(3,Math.round(zoom)+2)),ease:'Sine.easeInOut',duration:490});
    return () => {
      approach.stop();
      show();
      this.range.setVisible(!this.uiHidden);
      this.marker.setVisible(!this.uiHidden);
      camera.setFollowOffset(0,0);
      camera.setZoom(zoom);
      this.me.setPosture(null);
      if (this.mapId === id) this.me.teleport(home);
      mate.rise();
    };
  }

  private readonly sights = new Sights({
    now: () => this.serverNow(),
    cover: (on) => this.coverArts(on),
    here: () => this.me.tile,
    lift: (x, y) => this.world.groundLift(x, y),
    isWalkable: (x, y) => this.world.isWalkable(x, y),
    walkTo: (tile) => {
      this.workGoal = null;
      this.walkTo(tile);
    },
    sign: (name, x, y, up) => {
      this.addSign(name, 0, 0);
      const sign = this.signs.find((s) => s.tag === `sign-${name}`);
      const lift = this.world.groundLift(Math.floor(x), Math.floor(y)) + up;
      if (sign) Object.assign(sign, { x: gridToWorld(x, y).x, y: gridToWorld(x, y).y - lift });
      this.anchorGroundTag(`sign-${name}`, x, y, lift);
    },
    night: () => this.dayPhase === 'evening' || this.dayPhase === 'dawn',
    root: () => document.getElementById('hud')!,
  });
  /** 시작마을 축사의 문틈(2026-12-30, game/barnGap.ts) */
  private readonly barnGap = new BarnGap({
    scene: this,
    here: () => this.me.tile,
    lift: (x, y) => this.world.groundLift(x, y),
    walkTo: (tile) => {
      this.workGoal = null;
      this.walkTo(tile);
    },
    root: () => document.getElementById('hud')!,
    cover: (on) => this.coverArts(on),
    lost: () => this.hud.toast('듣지 못했습니다', '잠시 후 다시 시도해 주세요'),
  });
  private viewingArts = false;
  private coverArts(on: boolean) {
    this.viewingArts = on;
    if (on) this.keys.releaseDirections();
    this.cameras.main.setVisible(!on);
  }
  private readonly artsReady = new Set<string>();

  /** 해 보는 것: 놀이 기계, 사진기, 피아노, 서가, 출발선 옆에서 F를 하면 그 화면이 열린다(2026-12-25, game/plays.ts) */
  private readonly plays = new Plays({
    here: () => this.me.tile,
    facing: () => this.me.gridFacing,
    lift: (x, y) => this.world.groundLift(x, y),
    isWalkable: (x, y) => this.world.isWalkable(x, y),
    walkTo: (tile) => {
      this.workGoal = null;
      this.walkTo(tile);
    },
    waiting: () => this.road?.waiting === true,
    sign: (name, x, y, up) => {
      this.addSign(name, 0, 0);
      const sign = this.signs.find((s) => s.tag === `sign-${name}`);
      const lift = this.world.groundLift(Math.floor(x), Math.floor(y)) + up;
      if (sign) Object.assign(sign, { x: gridToWorld(x, y).x, y: gridToWorld(x, y).y - lift });
      this.anchorGroundTag(`sign-${name}`, x, y, lift);
    },
    root: () => document.getElementById('hud')!,
    portrait: (opts) => this.playPortrait(opts),
    riding: () => this.transit.locked,
    seated: () => this.seated !== null,
    coverArts: (on) => this.coverArts(on),
    standUp: () => this.standUp(),
    now: () => this.serverNow(),
    people: () => this.audience(),
    sit: (tile) => {
      this.walkTo(tile);
      this.seatGoal = tile;
    },
    replay: (npc, seq) => void this.replayHeart(npc, seq),
    stall: (id) => this.openNpcWindow(`stall-${id}`, this.stallKeeper(id)),
    cover: (on) => this.cameras.main.setVisible(!on),
    affinityChanged: () => void this.affinity.load(),
  });
  /** 강변의 놀이: 자전거, 등불, 물수제비, 연, 야시장(2026-12-30, game/riverPlay.ts) */
  private readonly riverPlay = new RiverPlay({
    cover: (on) => this.coverArts(on),
    root: () => document.getElementById('hud')!,
    now: () => this.serverNow(),
    me: () => this.me,
    other: (id) => this.others.get(id),
    busy: () => this.seated !== null || this.transit.busy || this.fishing.active || this.down || this.traveling,
    add: (spot) => this.plays.add(spot),
    texture: (name) => this.spriteTexture(name),
    side: () => this.riverside,
    tell: () => this.session.sendMove(this.me.tile.x, this.me.tile.y, 0),
    send: (note) => this.session.sendRiver(note),
    held: () => this.keys.workHeldSince !== null,
    toast: (title, detail) => void this.hud.toast(title, detail ?? ''),
    float: (text, x, y) => this.floatGold(text, x, y),
    stall: (id) => this.openNpcWindow(`stall-${id}`, null),
    save: () => this.session.flush(),
  });
  /** 공중에 걸린 줄과 빈 객차(2026-12-25, game/cableLine.ts) */
  private readonly cables = new CableLines({
    lift: (x, y) => this.world.groundLift(x, y),
    graphics: () => {
      const g = this.add.graphics();
      this.mapImages.push(g as unknown as Phaser.GameObjects.Image);
      return g;
    },
    image: (name) => {
      const image = this.add.image(0, 0, this.spriteTexture(name));
      this.mapImages.push(image);
      return image;
    },
    onTurn: (redo) => this.viewRelayout.push(redo),
  });
  /** 직접 하는 낚시(2026-12-24, game/fishing.ts) */
  private readonly fishing = new Fishing(this, {
    me: () => this.me,
    mapId: () => this.mapId,
    water: (x, y) => this.world.inBounds(x, y) && this.world.map.terrain[x + y * this.world.map.size] === Terrain.Water && !this.world.map.solid[x + y * this.world.map.size],
    walkable: (x, y) => this.world.isWalkable(x, y),
    level: (x, y) => {
      const { hill } = this.world.map;
      if (!hill) return 0;
      if (hill.slopeAt(x, y)) return -1;
      // 강변의 낚시 다리는 물보다 한 단 높은 널다리라, 강물을 다리와 같은 단으로 센다.
      const raised = this.mapId === 'cityriver' && this.world.map.terrain[x + y * this.world.map.size] === Terrain.Water;
      return hill.levelAt(x, y) + (raised ? 1 : 0);
    },
    lift: (x, y) => this.world.groundLift(x, y),
    idleNear: (tile) => this.world.spotNear(tile) !== undefined,
    stopIdle: () => this.stopWork(),
    save: () => this.session.flush(),
    held: () => this.keys.workHeldSince !== null || this.input.manager.pointers.some((p) => p.isDown && !p.rightButtonDown()),
    walkTo: (tile) => {
      this.workGoal = null;
      this.walkTo(tile);
    },
    toast: (title, detail, rare) => void this.hud.toast(title, detail, rare),
    announce: () => this.announceWork(),
    shake: () => void this.cameras.main.shake(110, 0.003),
  });
  /** 광산(2026-12-25, game/mine.ts) */
  private readonly mine = new Mine(this, {
    me: () => this.me,
    mapId: () => this.mapId,
    travel: (to, arrival) => this.travel(to, undefined, arrival),
    dropGround: (key) => {
      if (!this.textures.exists(key)) return;
      if (this.ground.texture.key === key) this.ground.setTexture('__DEFAULT');
      this.textures.remove(key);
    },
    inMineView: (work) => {
      const now = viewTurn();
      const size = this.world.map.size;
      setView(savedTurn('mine'), mapSize('mine'));
      try {
        work(mapSize('mine'));
      } finally {
        setView(now, size);
      }
    },
    art: (key, paint, x, y) => this.addMapArt(key, paint, x, y),
    warm: (key, paint) => {
      if (this.paintedArt.has(key)) return;
      const art = paint();
      this.paintedArt.set(key, art);
      this.textures.addCanvas(key, art.canvas);
    },
    guard: (image) => {
      this.keepClear.add(image);
      if (viewTurn()) this.keepViewClear();
    },
    setSolid: (x, y, on) => {
      this.world.map.solid[x + y * this.world.map.size] = on ? 1 : 0;
    },
    walkable: (x, y) => this.world.isWalkable(x, y),
    walkTo: (tile) => {
      this.workGoal = null;
      this.walkTo(tile);
    },
    toast: (title, detail) => void this.hud.toast(title, detail ?? ''),
    walking: () => this.me.moving || this.route.length > 0,
    changed: () => this.stockChanged(),
    foe: () => !!this.nearFoe(),
    foeNear: (hurt) => this.nearFoe(hurt ? HURT_TILES : NEAR_TILES, hurt),
    fight: () => {
      const foe = this.nearFoe();
      if (!foe || !this.canAct) return;
      if (!this.inventory.selectedArm) {
        this.fightSlot = this.inventory.selected;
        this.inventory.select(foe.slot);
      }
      const arm = this.inventory.selectedArm;
      const at = gridToWorld(foe.x, foe.y);
      if (arm) this.attack(arm, { x: at.x, y: at.y - BULLET_HEIGHT });
    },
    calm: () => {
      if (this.fightSlot !== null && this.inventory.selectedArm) this.inventory.select(this.fightSlot);
      this.fightSlot = null;
    },
    hp: (hp) => this.onHp(this.session.profile.id, hp, null),
    health: () => ({ hp: this.me.hp, max: this.me.maxHp }),
    exp: (level, exp) => this.gainExp(level, exp),
    float: (text, x, y) => this.floatGold(text, x, y),
    shake: () => void this.cameras.main.shake(90, 0.002),
    root: () => document.getElementById('hud')!,
    gold: (value) => {
      const gold = parseGold(value);
      if (gold !== null) this.economy.setGold(gold);
    },
    myGold: () => this.economy.gold,
    price: (base) => goldText(this.economy.killGold(base)),
    lightDepth: DEPTH_DAYLIGHT + 0.5,
    onTurn: (place) => void this.viewRelayout.push(place),
    // 새로고침해 바로 들어올 때는 맵을 올린 뒤에 내 그림이 생긴다.
    mySpot: () => this.me?.anchor ?? null,
    toWorld: (x, y) => {
      const at = this.game.canvas.getBoundingClientRect();
      return this.cameras.main.getWorldPoint(((x - at.left) * this.scale.width) / at.width, ((y - at.top) * this.scale.height) / at.height);
    },
  });
  /** 광산에서 무기를 들기 전에 고른 칸(fight) */
  private fightSlot: number | null = null;

  /** 든 무기(없으면 단축키 칸의 첫 무기)가 닿는 가장 가까운 몬스터와 그 무기의 칸. 벽 너머는 치지 않는다 */
  private nearFoe(within?: number, through = false) {
    const { inventory, monsters } = this;
    const armed = inventory.selectedArm;
    const slot = armed ? inventory.selected : inventory.slots.findIndex((stack) => !!stack && !!inventory.armOf(stack.id));
    const arm = armed ?? (slot >= 0 ? inventory.armOf(inventory.slots[slot]!.id) : null);
    if (!arm || !monsters) return undefined;
    const { x, y } = this.me.position();
    const from = { x: x + 0.5, y: y + 0.5 };
    const { melee, range } = WEAPONS[arm.kind];
    const reach = within ?? (melee ? range : Math.min(range, FOE_TILES));
    const far = (to: Point) => Math.hypot(to.x - from.x, to.y - from.y);
    const level = this.world.shotLevelAt(Math.floor(from.x), Math.floor(from.y));
    const clear = (to: Point) => {
      const n = Math.ceil(far(to) * 4);
      for (let i = 1; i < n; i++) if (this.world.blocksShots(Math.floor(from.x + ((to.x - from.x) * i) / n), Math.floor(from.y + ((to.y - from.y) * i) / n), level)) return false;
      return true;
    };
    const [foe] = monsters.targets().filter((each) => far(each) <= reach && (through || clear(each))).sort((a, b) => far(a) - far(b));
    return foe && { x: foe.x, y: foe.y, slot };
  }

  /** 줍기를 서버에 묻는 중이면 true. F를 연달아 눌러도 한 번만 묻는다. */
  private picking = false;
  /** 메모 위에 서면 뜨는 글: 지난번 본 메모 id(없으면 0)와 칸 */
  private readonly memoPeek = { id: 0, x: -1, y: -1 };
  /** 땅의 메모 id마다 받아 둔 쓴 사람과 글. 메모 글은 바뀌지 않는다. */
  private readonly memoTexts = new Map<number, { author: string; body: string }>();
  /** 글을 서버에 묻는 중인 메모 id */
  private readonly memoReading = new Set<number>();
  /** 메모 글을 서버에 물은 횟수(성능 확인용) */
  memoReads = 0;
  /** 칸별 자원 그림. 작업할 때 흔들린다. */
  private readonly spotImages = new Map<string, Phaser.GameObjects.Image>();
  private chimneySmoke: Phaser.GameObjects.Image[] = [];
  /** 온천의 김(hillMaps.ts steams)과 지금 보이는 장 */
  private steams: Phaser.GameObjects.Image[] = [];
  private steamFrame = -1;
  /** 강물의 윤슬(hillMaps.ts glints)과 지금 보이는 장 */
  private glints: Phaser.GameObjects.Image[] = [];
  private glintFrame = -1;
  /** 밤에 탈것을 따라가는 빛들과 그 빛을 만든 맵(맵을 옮기면 빛이 지워지므로 다시 만든다). id는 지금 쓰는 사람 */
  private rideLamps: { map: string; all: { id: string | null; light: SteadyLight }[] } = { map: '', all: [] };
  /** 놀이동산의 도는 그림들(회전목마, 관람차, 아치 문. game/fairRides.ts) */
  private fair: FairRides | null = null;
  /** 놀이공원에서 누르면 그 자리에서 일어나는 일(성 안과 구역마다 하나. game/fairFun.ts) */
  private fairFun: FairFun | null = null;
  /** 번화가에서 스스로 움직이는 것들(game/downTown.ts) */
  private downtown: DownTown | null = null;
  private school: SchoolPlays | null = null;
  private store: StoreLife | null = null;
  /** 분수의 움직이는 물줄기(hillMaps.ts fountains)와 지금 보이는 장 */
  private sprays: Phaser.GameObjects.Image[] = [];
  private sprayFrame = -1;
  private readonly paintedArt = new Map<string, Art>();
  /** 작업 중이면 시작 시각, 아니면 null */
  /** 작업을 시작한(또는 마지막으로 자원을 얻은) 시각. performance.now 기준이라 탭이 숨어도 흐른다. */
  private workStartedAt: number | null = null;
  /** 일하고 있는 자원 칸 */
  private workSpot: Tile | null = null;
  /** 서버가 작업을 연달아 거절한 횟수 */
  private harvestFails = 0;
  private portalFrame = 0;
  private traveling = false;
  /** 높낮이가 있는 맵으로 가는 중: 그 바닥의 텍스처 이름, 화면이 다 어두워진 뒤 바닥이 구워지면 할 일, 그 맵의 그림을 다 읽었는지, 눈을 얹을 남은 그림과 그 맵(bakeAhead) */
  private ahead: { key: string; r: number; arrive: (() => void) | null; art: boolean; warm: SpriteName[]; snow: SpriteName[]; to: MapId; waitFrom: number } | null = null;
  private down = false;
  /** 지금 들고 있는 무기의 단축키 칸 id(기본 권총 'pistol', 자루 'gear:<id>'). 없으면 null */
  private armedWith: ItemId | null = null;
  private nextShotAt = 0;
  /** 사격 번호. 서버가 산탄 한 번을 한 발로 센다(hit_player의 shot). 새로고침해도 겹치지 않게 시각에서 시작한다. */
  private shotSeq = Date.now();
  /** 총마다(단축키 칸 id) 남은 탄과 재장전이 끝나는 시각(this.time.now 기준) */
  private readonly mags = new Map<ItemId, { left: number; reloadUntil: number }>();
  private reloadRing: Phaser.GameObjects.Graphics | null = null;
  private reloadStep = -1;
  private nextNoticeAt = 0;
  private shotsFired = 0;
  private nextMinimapAt = 0;
  /** 지역 전체지도: 다음에 견줄 시각과 마지막으로 그린 상태 */
  private nextChapterAt = 0;
  private chapterSeen = '';
  /** 대륙 지도(2026-12-22): 다녀온 언덕 맵(서버 기록과 이번 접속에서 들어간 맵)과 그 목록이 바뀐 횟수, 마지막으로 견준 상태 */
  private readonly visits = new Set<string>();
  private visitsVersion = 0;
  private nextWorldAt = 0;
  private worldSeen = '';
  /** 미니맵에 지난번 그린 값(그림 번호, 블록 판, 숨은 방, 내 칸, 다른 사람 칸들). 모두 같으면 다시 그리지 않는다. */
  private readonly minimapSeen: number[] = [];
  /** 맵을 옮기거나 미니맵을 펴면 올려서 다음 확인 때 꼭 그리게 한다. */
  private minimapEpoch = 0;
  /** 미니맵을 그린 횟수(성능 확인용) */
  minimapDraws = 0;

  /** 엘리베이터에 탄 층. 버튼판의 내리기를 누르면 이 층으로 나간다. 새로고침하면 1층이다. */
  private elevatorFloor: TowerId = 'tower1';

  /** 휴대폰에서 누른 곳까지 남은 칸. 비어 있으면 걷지 않는다. */
  private route: Tile[] = [];
  private routeGoal: Tile | null = null;
  private routeMarker!: Phaser.GameObjects.Graphics;
  /** 휴대폰에서 다른 플레이어나 몬스터를 눌러 공격을 시작한 손가락. 뗄 때까지 연사한다. */
  private firing: Phaser.Input.Pointer | null = null;
  /** 휴대폰 당기기(2026-12-26, stick.ts). 손가락 화면에서만 만들고, 조작 방식이 '당기기'일 때만 손가락을 맡긴다. */
  private stick: Stick | null = null;
  /** 당기기에서 무기를 겨눈 각도: 공격하는 손가락이나 걷는 쪽이고, 둘 다 없으면 마지막 것이다. */
  private aimed = 0;
  /** 지금 맵을 옮기는 것이 길 끝에서 걸어 넘어가는 것인지(travel의 onFoot) */
  private crossing = false;
  /**
   * 휴대폰에서 누르고 있는 손가락: 누른 화면 자리, 그 자리의 맵 좌표, 누른 시각, 길게 누르기를 이미 봤는지.
   * 손을 떼면 누르기(걷기, 놓기, 일하기), 오래 누르면 블록 회수다. 맵 좌표는 누를 때 정한다(걷는 동안 화면이 따라 움직여서).
   */
  private press: { pointer: Phaser.Input.Pointer; x: number; y: number; wx: number; wy: number; at: number; checked: boolean } | null = null;
  /** 휴대폰에서 자원을 눌러 걸어가는 중이면 그 자원 칸. 닿으면 일을 시작한다. */
  private workGoal: Tile | null = null;

  /** 던전 몬스터와 작업장 몬스터(2026-11-29). 둘 다 아니면 null */
  private monsters: MonsterField | null = null;
  /** 작업장 몬스터가 다시 생겨도 되는 시각(performance.now 기준, 서버 답으로 맞춤)과 서버에 마지막으로 물은 시각. 작업장이 아니면 null */
  private workMonster: { place: WorkId; readyAt: number; checkedAt: number; checking: boolean } | null = null;
  private stopMonsterTicker: (() => void) | null = null;
  /** 몬스터 보상을 차례로 받는 줄과 마지막으로 부른 시각 */
  private killClaims: Promise<void> = Promise.resolve();
  private lastKillClaimAt = 0;

  /** 농장 땅과 작물 그림. 농장이 아니면 null */
  private farm: FarmField | null = null;
  /**
   * 서버에 보낸 농장 요청. 칸마다 하나만 둔다: 같은 칸만 막고 다른 칸은 앞 요청을 기다리지 않고 바로 보낸다
   * (2026-11-28 농장 UX life-1127.md 2.2의 1번, 예전에는 하나라도 가는 중이면 누른 것을 버렸다).
   */
  private readonly farmPending = new Map<number, Promise<void>>();
  /** 구획 돌보기를 보내 답을 기다리는 구획(왼쪽 위 칸의 키). 그동안 그 구획의 한 칸 요청은 보내지 않는다. */
  private readonly farmTending = new Set<number>();
  /** 칸마다 내가 다시 칭찬·비난할 수 있는 시각(ms)과 그 작물의 심은 시각. 안내 창이 "다음 9분"으로 보인다. */
  private readonly voteNext = new Map<number, { at: number; next: number }>();
  /** 2초 안에 거둔 것을 한 줄로 묶는 알림(2026-11-28 농장 UX 6번): 떠 있는 알림, 묶는 끝 시각, 작물·등급별 개수 */
  private harvestToast: { toast: Toast; until: number; piles: Map<string, number> } | null = null;
  /** F를 길게 눌러 구획 돌보기를 이번 누름에 이미 했는지(F를 떼면 풀림) */
  private tendHeldDone = false;

  /** 휠로 다음 배율을 바꿀 수 있는 시각 */
  private nextZoomAt = 0;

  /** 포션을 마시는 중(서버 답을 기다림) */
  private drinking = false;

  /** 마우스가 가리키는 설치된 블록(큰 가구가 덮은 칸이면 그 칸) */
  private hoveredBlock: Tile | null = null;
  /** 마우스가 가리키는 빈 바닥 칸 */
  private hoveredGround: Tile | null = null;
  /** 마우스가 가리키는 뒤쪽 벽 칸(벽지·벽걸이를 붙이는 맵에서만) */
  private hoveredWall: WallCell | null = null;
  /** 이 맵에서 벽지·벽걸이를 놓지 못하는 벽 칸("x,y", 문과 포탈 뒤) */
  private blockedWalls = new Set<string>();
  /** 마우스가 가리키는 천장에 매단 것의 놓은 칸(2026-11-27) */
  private hoveredCeil: Tile | null = null;
  /** 문짝·창문처럼 블록 그림 위에 겹치는 그림: 블록 키 "x,y,z" → 그림 */
  private readonly blockExtras = new Map<string, Phaser.GameObjects.Image>();
  /** 놓인 문: 키 "x,y". closeAt은 닫기로 한 때(0이면 정하지 않음) */
  private readonly doors = new Map<string, { x: number; y: number; z: number; open: boolean; half: boolean; closeAt: number }>();
  /** 누가 칸을 옮겼거나 문이 놓여 문을 다시 볼 차례 */
  private doorsDirty = false;
  private nextDoorAt = Infinity;
  private doorTile = { x: -1, y: -1 };
  /** 이 맵의 걸어서 지나가는 문(빈방·발코니의 발코니 문, 4층 발코니 문, 빌라 현관문, 2026-11-27, 마을 건물 문·건물 안 나가는 문, 2026-11-28). 빌라 복도는 열 개, 시작마을은 여덟 개다. */
  private walkDoors: WalkDoor[] = [];
  /** 이 방에서 나가는 문: 문 앞 칸에 고리와 이름이 선다 */
  private exitDoor?: WalkDoor;
  /** 빌라 방 주인(호수 → 주인 id·닉네임). 복도에 들어올 때 서버에서 한 번 읽는다(null이면 아직 못 읽음). */
  private villaOwners: Map<number, { owner: string; nickname: string }> | null = null;
  /** 빌라 '내 방으로 하기' 창이 떠 있는 동안의 문(그동안 그 문은 열지 않음) */
  private villaAsking: Portal | null = null;
  private villaModal: Modal | null = null;
  /** 문으로 넘어가는 중: 문이 다 열리길 기다렸다가 문 칸으로 한 걸음 들어가며 맵을 옮긴다. */
  private doorPass: Portal | null = null;
  /** 휴대폰에서 문을 눌러 문 앞 칸으로 걸어가는 중이면 그 문 칸 */
  private doorGoal: Portal | null = null;
  /** 건물 안·농장 NPC(2026-11-28, npcs.ts) */
  private npcs!: NpcCrew;
  /** 부재 중 친구와 마을 우편함(2026-12-04) */
  private away!: AwayCrew;
  /** 걷는 신규 주민(2026-12-11 NPC 생활 2단계, npcWalker.ts)과 시작마을 행인(2c, passers.ts) */
  private residents!: ResidentCrew;
  /** 범위 밖 주민을 눌러 걸어가는 중이면 그 주민(닿았을 때 범위 안이면 인사) */
  private residentGoal: ResidentWalker | null = null;
  /** 크리스마스(2026-12-04, xmas.ts): 트리 장식, 밤 전구 빛 그림, 내리는 눈, 트리 그림 자리, 트리 앞으로 걸어가는 중 */
  private xmasTree: XmasTreeView | null = null;
  private xmasGlows: Phaser.GameObjects.Image[] = [];
  private snow!: SnowFall;
  private xmasTreeAt: { x: number; y: number } | null = null;
  private treeGoal = false;
  /** 범위 밖 NPC를 눌러 범위 안으로 걸어가는 중이면 그 NPC(닿으면 말을 건다) */
  private npcGoal: Npc | null = null;
  /** 휴대폰에서 누른 앉을 자리(손이 닿지 않아 걸어가는 중). 옆 칸에 닿으면 앉는다. */
  private seatGoal: (Tile & { lunch?: string }) | null = null;
  /** PC 마우스가 NPC 위인지(손가락 커서를 바뀔 때만 바꿈) */
  private npcHover = false;
  /** 발코니 맵 밖의 밤 도시 야경. 그 맵에서만 그린다. */
  private city!: CityView;
  /** 발코니 카메라 자리를 마지막으로 맞춘 화면 크기·배율 */
  private balconyView = '';
  /** 발코니(7층·4층)처럼 캐릭터를 화면 (60%, 62%)에 두고 따라가는 맵인지 */
  private balconyCam = false;
  /** 옥상·바깥 계단·4층 발코니의 도시 풍경 그림(지금 시간대 한 벌만 읽음)과 맵 밖 풍경 층(2026-11-27) */
  private phaseArt!: PhaseArt;
  private skyline!: Skyline;
  /** 캠프파이어 맵 밖 하늘·별·산·숲과 별똥별(2026-11-28, campfire.ts) */
  private campSky!: CampSky;
  /** 모험 지역 맵 바깥 빈 곳의 지역 배경 그림(2026-12-03) */
  private advBackdrop!: AdventureBackdrop;
  /** 맵 바깥 풍경 그림(월드 고정, 2026-12-03 낚시터부터) */
  private workBackdrop!: MapBackdrop;
  /** 맵 바깥으로 이어지는 땅(2026-12-21, outland.ts) */
  private outland!: OutlandLayer;
  private orchard: Orchard | null = null;
  private ranch: Ranch | null = null;
  /** 농장 바깥 언덕의 풍차 날개(2026-12-24, farmView.ts). 농장에 있을 때만 있다. */
  private farmSails: FarmSails | null = null;
  /** 바닥 그림을 놓을 월드 자리와 배율(배경 위 바닥: 칠한 곳만 잘라 배경 그림 격자에 놓음). 없으면 worldRect 왼쪽 위, 1배 */
  private groundOffsets = new Map<string, { x: number; y: number; scale: number }>();
  /** 배경 위 바닥(낚시터) 굽기: 여러 프레임에 나눠 하고(update), 다 구우면 ImageBitmap으로 바꿔 다음 프레임에 올려 바꿔 낀다. upload: 올릴 그림(바꾸는 중이면 null) */
  private floorJob: { id: MapId; job: BackdropFloorJob; started: number; upload?: ImageBitmap | HTMLCanvasElement | null } | null = null;
  /** 확인용: 배경 위 바닥을 마지막으로 구운 시간(ms): 시작부터 바꿔 낄 때까지, 무늬 읽기, 칠하기(합), 텍스처 올리기, 걸린 프레임 수 */
  floorStats: { wallMs: number; readMs: number; paintMs: number; uploadMs: number; frames: number; maxStepMs: number } | null = null;
  /**
   * 낚시터 배경 B(2026-12-06 사용자 "B로 해", 2026-12-07 돌린 바닥을 셰이더로 다시 굽게 고침): 회전 0 바닥(-bd)을 구울 때 배경 그림에서 뗀 무늬로
   * 만든 방향별 셰이더와 바닥 픽셀 격자. 돌린 방향 바닥은 누를 때 이것으로 굽는다(paintBackdropTurn, FloorBaker). 배경 그림은 어느 방향에서나 그대로다.
   * 맵을 떠나도 둔다(-bd 바닥처럼 다음에 들어올 때 바로 씀, 4K 그림 무늬 약 5MB).
   */
  backdropTurn: { id: MapId; shaders: (r: number) => FloorShaders; frame: FloorFrame } | null = null;
  /** 지금 맵의 모닥불 불꽃(시작마을 2×2칸, 캠프파이어 맵 큰 불): 90ms마다 다음 장이고, 장작을 넣으면 1.6초 큰 불꽃 */
  private campFlame: { image: Phaser.GameObjects.Image; base: FlameArt; art: FlameArt; frame: number; at: { x: number; y: number } } | null = null;
  /** 캠프파이어 맵 큰 불 위로 늘 오르는 불티(불꽃과 같은 타이머로 넘김) */
  private campEmbers: { image: Phaser.GameObjects.Image; art: FlameArt; frame: number } | null = null;
  private campFlameTimer: Phaser.Time.TimerEvent | null = null;
  /** 캠프파이어 맵 큰 불의 빛(장작을 넣으면 1.35배에서 천천히 1로) */
  private campFireLight: SteadyLight | null = null;
  /** 큰 불꽃이 끝나는 때(this.time.now). 그 사이 또 넣으면 다시 1.6초 */
  private flareUntil = 0;
  private flareTween: Phaser.Tweens.Tween | null = null;
  /** 내가 마지막으로 장작을 넣은 때(this.time.now). 1분 안이면 F가 아무것도 하지 않는다(기획 4 "확인 창도 뜨지 않음"). */
  private lastFuelAt = -Infinity;
  private fuelModal: Modal | null = null;
  private fuelBusy = false;
  /** 방금 떠난 맵이 캠프파이어 맵이었는지(그 맵 그림을 지울지) */
  private campArtUsed = false;
  /** 시간대 색을 곱하는 층 그림·소품(옥상·바깥 계단) */
  private floorTinted: Phaser.GameObjects.Image[] = [];
  /** 놓인 끼우는 창문(밖 그림을 낮·밤으로 바꿔 끼움): 키 "x,y,z" */
  private readonly windows = new Set<string>();
  /** 창밖 그림의 시간대(한국 시간, 바깥 맵과 같음) */
  private dayPhase: DayPhase = 'morning';
  /** 내가 가구에 앉았거나 누웠는지: 자세, 일어나 설 칸, 앉은 칸 */
  private seated: { kind: Posture; from: Tile; seat: Tile } | null = null;
  /** 건물 안 층 바닥·벽 그림과 빌라 방 현관문 그림(화면 회전 때 바꿔 끼움). 다른 맵이면 null */
  private interiorFloor: Phaser.GameObjects.Image | null = null;
  private villaDoorImage: Phaser.GameObjects.Image | null = null;
  /** Q/E: 아직 하지 않은 마지막 회전(±1, 없으면 0). 걸음이 끝나거나 돌던 것이 끝나면 한다. */
  private turnWanted: 1 | -1 | 0 = 0;
  /**
   * 회전 애니메이션(2026-12-06 회전 2단계, turnMotion.ts): 움직이는 엔진, 도는 동안·다 돈 뒤 카메라가 가운데에 두는 점(월드 px),
   * 누른 순간 화면 가운데 땅 점(격자 소수 좌표, 새 배치에서 그 점을 다시 찾음), 돌아갈 방향, 다 돈 뒤 카메라를 붙잡아 둔 동안의 내 자리,
   * 그림마다 따로 정한 움직이는 법(소품 띠·나가는 문), 벽 간판의 벽 밑 땅 점.
   */
  private turnMotion!: TurnMotion;
  private readonly turnFocus = { x: 0, y: 0 };
  private turnGround = { gx: 0, gy: 0 };
  /** 축 땅 점의 높이(px, 언덕 맵에서 내 땅 높이) */
  private turnLift = 0;
  private turnTo = 0;
  private turnHold: { x: number; y: number; moved: boolean } | null = null;
  private readonly turnRigs = new Map<Phaser.GameObjects.GameObject, () => Mover | null>();
  /** 작업장 가장자리 줄에 선 소품 띠와, 지금 그 변이 앞 변인지(앞 변이면 늘 반투명, keepViewClear) */
  private readonly frontEdgeProps = new Map<Phaser.GameObjects.Image, () => boolean>();
  /** 이 층의 소품 자리(showTurnProp): 다른 방향 띠 그림을 미리 만들 때 쓴다(warmTurnProps). */
  private turnProps: Building[] = [];
  /**
   * 시작마을 지울 수 있는 장식의 그림 치우기(2026-12-13, townDecor.ts): 장식 key → 그 장식 그림을 감추는 함수. 맵을 그릴 때 채운다.
   * 난간은 칸마다 이음 그림을 다시 고르는 함수(railDress)도 둔다(이웃 난간을 지우면 팔을 거둠).
   */
  private decorViews = new Map<string, { images: () => readonly Phaser.GameObjects.Image[]; hide: () => void }>();
  private railDress = new Map<string, () => void>();
  /** 마우스(또는 길게 누르기)로 가리킨 지울 수 있는 장식과, 그것을 찾은 포인터 자리·장식 상태(같으면 다시 찾지 않음) */
  private hoveredDecor: TownDecor | null = null;
  private decorHoverKey = '';
  private decorHoverHit: TownDecor | null = null;
  /** 지우기 요청을 보내는 중인 장식(두 번 누르면 한 번만 보냄) */
  private decorRemoving: string | null = null;
  /**
   * 시작마을 지운 바닥(2026-12-13 PM 덧붙임): 방향 r 바닥 그림(this.fieldTextureKey(r))에 맨땅으로 칠한 칸("x,y").
   * 구울 때(paintFieldBare) 채우고, 그 뒤 지운 칸은 GPU 텍스처의 그 칸 픽셀 줄만 고친다(patchFieldBare). 지우기를 받은 바닥 요청(floorRemoving)은 한 번만 보낸다.
   */
  private readonly fieldPainted = new Map<number, Set<string>>();
  /** 방향마다 그 바닥 그림의 경계석을 그릴 때 포장 바닥 타일이 깔려 있던 지운 칸(경계석을 뺀 칸). 블록이 바뀌면 syncFieldBare가 견줘 고친다 */
  private readonly fieldCover = new Map<number, Set<string>>();
  /** 방향마다 원래 바닥 그림을 받아 경계석을 되돌릴 지운 칸(받는 동안 모은 칸을 그림 한 번 풀어 한꺼번에) */
  private readonly curbBackWait = new Map<number, Set<string>>();
  /** 지운 바닥 칸에 포장처럼 보이는 바닥 타일이 깔렸는지(그 쪽 이웃 경계석을 뺌) */
  private readonly curbCovered = (x: number, y: number) => tileHidesCurb(this.world?.blockAtLevel(x, y, 0));
  private floorRemoving: string | null = null;
  private readonly signBases = new Map<string, () => Point>();
  /** 지금 맵에서 가까이 갔을 때만 보이는 건물(NEAR_ONLY): 이름표와 바닥 칸 */
  private nearOnly: { tag: string; name: string; x: number; y: number; w: number; d: number }[] = [];
  /** 회전을 잰 값(개발 확인용): 바닥 굽기와 바꾸는 일 ms */
  readonly turnTimes: { r: number; bakeMs: number; swapMs: number }[] = [];
  /**
   * 건물 안 층 회전(2026-12-06 1.5단계): 층 그림을 나눠 굽는 줄, 그림이 다 구워지기를 기다리는 회전(큰 층에서 Q/E를 누른 뒤, 없으면 null),
   * 화면을 돌릴 때 다시 놓을 맵 그림들(소품 띠, 나무, 사이 벽, 난간, 문, 간판), 돌린 화면에서 포탈·문·NPC를 덮는지 다시 볼 맵 그림,
   * 포탈·문을 덮어 반투명하게 둔 놓인 블록. 맵을 떠나면 비운다.
   */
  readonly floorBaker = new FloorBaker(
    this,
    (id, r) => this.floorBaked(id, r),
    (id, r) =>
      this.backdropTurnOn(id)
        ? this.backdropTurnJob(r)
        : TURN_WORKS.has(id)
          ? this.workGroundJob(id, r)
          : id === 'villa1'
            ? paintLobbyJob(r, this.world.map.size)
            : id === DEFAULT_MAP
              ? fieldJob(r, this.dayPhase === 'evening', (canvas, k) => this.paintFieldBare(canvas, k))
              : null,
    (id, r) => (this.backdropTurnOn(id) ? backdropTurnKey(id, r) : id === DEFAULT_MAP ? this.fieldTextureKey(r) : floorKey(id, r)),
  );
  private turnPending: { r: number; step: 1 | -1 } | null = null;
  /** 시작마을 방향별 건물 그림: 받거나 미리 만드는 중(busy), 다 됨(ready). 맵을 떠나면 비운다(villageArtsReady) */
  private readonly villageArts = new Map<number, 'busy' | 'ready'>();
  /** 아직 소품 띠 그림을 다 만들지 못한 방향과 그 일(warmPropsFor) */
  private readonly propsWarm = new Map<number, Generator<void, void, void>>();
  private viewRelayout: (() => void)[] = [];
  private viewCovers: Phaser.GameObjects.Image[] = [];
  /** 시작마을 우체통 띠(2026-12-12 B2, PM "우체통이 가려지면 안 됨"): 포탈·게시판처럼 돌린 화면에서 덮는 그림을 반투명하게 둔다(keepClear) */
  private mailboxStrips: readonly Phaser.GameObjects.Image[] = [];
  private readonly keptBlocks = new Set<Phaser.GameObjects.Image>();
  /** 앉았거나 누운 다른 사람: id → 자세 */
  private readonly otherPoses = new Map<string, Posture>();
  private lastToggleAt = 0;
  /** 방 전등(2026-12-02): 지금 보는 방이 꺼져 어두운지, 마지막으로 안 서버 상태, 스위치 그림, 마지막으로 누른 때 */
  private roomDark = false;
  private roomLightOff = false;
  private roomSwitch: Phaser.GameObjects.Image | null = null;
  private lastSwitchAt = 0;
  /** 바닥 타일만 담는 층(2026-11-24). 층 안의 깊이는 놓을 때만 정렬된다. */
  private floorTiles!: Phaser.GameObjects.Layer;

  constructor(
    private readonly inventory: Inventory,
    private readonly hud: Hud,
    private readonly keys: Keys,
    private readonly chat: ChatBox,
    private readonly tags: NameTags,
    private readonly minimap: Minimap,
    private readonly session: GameSession,
    private readonly economy: Economy,
    private readonly office: OfficeWindow,
    private readonly shop: ShopWindow,
    private readonly castle: CastleWindow,
    private readonly fame: FameWindow,
    private readonly elevator: ElevatorWindow,
    private readonly casino: CasinoWindows,
    private readonly notices: NoticeBar,
    private readonly board: BoardWindow,
    private readonly wanted: WantedPanel,
    private readonly exchange: ExchangeWindow,
    private readonly market: Market,
    private readonly groundUi: GroundUi,
    private readonly dungeonWindow: DungeonWindow,
    private readonly monsterKinds: MonsterKind[],
    private readonly coop: CoopWindow,
    private readonly forge: ForgeWindow,
    private readonly adventure: Adventure,
    private readonly adventureWindow: AdventureWindow,
    private readonly chapterMap: ChapterMap,
    private readonly boxUi: BoxUi,
    private readonly worldMap: WorldMap,
  ) {
    super('game');
    this.mapId = isMapId(session.profile.map) ? session.profile.map : DEFAULT_MAP;
    this.level = BigInt(session.profile.level);
    this.exp = session.profile.exp;
    // 대륙 지도를 처음 열기 전에 서버의 방문 기록을 한 번 받아 둔다(작은 목록 하나).
    void myMapVisits().then((list) => this.addVisits(list));
  }

  create() {
    onExperience((id) => this.myMate.did(id));
    startTicker(WORK_TICK_MS, () => this.updateWork());
    // 화면 회전 애니메이션(2026-12-06 회전 2단계): 첫 맵을 그리기(showMap) 전에 만든다.
    this.turnMotion = new TurnMotion(this, {
      collect: () => this.collectTurn(),
      swap: () => this.swapTurn(),
      placed: () => this.placeTurnTags(),
      done: () => this.endTurn(),
    });
    for (const _ of baseTextures(this));
    this.ground = this.add.image(0, 0, this.groundTexture(this.mapId)).setOrigin(0, 0).setDepth(DEPTH_GROUND);
    this.daylight = new Daylight(this, DEPTH_DAYLIGHT);
    // 등 빛무리는 밤 덮개 바로 위, 지옥 던전 Gloom(+0.5)보다 아래다. 진하기는 시간대를 따른다.
    this.glows = new Lights(this, DEPTH_DAYLIGHT + 0.2, this.daylight.current);
    // 크리스마스 내리는 눈은 밤 덮개와 빛무리 위(화면에 붙음)
    this.snow = new SnowFall(this, DEPTH_DAYLIGHT + 0.3);
    this.torchLight = new TorchLight(this);
    this.dayPhase = this.daylight.current;
    this.daylight.onPhase = (phase, fade) => {
      this.glows.setPhase(phase, fade);
      this.setDayPhase(phase);
      // 밤에는 맵 밖 먼 건물의 창에 불을 켠다(outlandLayer.ts).
      this.outland?.setNight(phase === 'evening', fade);
      for (const glow of this.xmasGlows) glow.setAlpha(XMAS_GLOW_ALPHA[phase]);
      // 무기 금빛의 밤 빛 그림 진하기와 +30 효과 깊이(맵에 들어갈 때도 불림, weaponGlow.ts)
      setGoldNight(this, this.mapId, phase, DEPTH_DAYLIGHT, this.roomDark);
      // 시간대가 바뀌면 시작마을 곡을 낮·밤으로 3초 겹쳐 바꾼다(sound-plan.md 1절 2번).
      if (fade && this.mapId === 'plains') this.syncBgm(3);
    };
    // 블록 덩어리가 화면을 다시 볼 때 켤 플레이어 조명을 다시 고른다.
    this.blockChunks.onView = (view) => this.glows.setView(view);
    this.flashlight = new Flashlight(this, DEPTH_DARKNESS);
    this.gloom = new Gloom(this, DEPTH_DAYLIGHT + 0.5);
    // 야경은 바닥 그림(0)보다 뒤에 깐다.
    this.city = new CityView(this, DEPTH_GROUND - 1);
    // 옥상·바깥 계단·4층 발코니 풍경도 같은 자리에 깐다(cityViews.ts).
    this.phaseArt = new PhaseArt(this, this.daylight.current);
    this.skyline = new Skyline(this, this.phaseArt, DEPTH_GROUND - 1);
    this.campSky = new CampSky(this, DEPTH_GROUND - 1);
    // 모험 지역 배경 그림은 그보다도 뒤(맵 뒤 가장 아래)에 깐다.
    this.advBackdrop = new AdventureBackdrop(this, DEPTH_GROUND - 2);
    // 그림을 다 읽으면 바닥을 배경 그림과 같은 그림체로 다시 굽는 맵(낚시터)은 바닥을 바꿔 낀다(backdropFloor).
    this.outland = new OutlandLayer(this, DEPTH_GROUND - 1, { x: CAMERA_PAD_X, y: CAMERA_PAD_Y }, DEPTH_DAYLIGHT + 0.1);
    this.outland.setNight(this.daylight.current === 'evening', false);
    this.workBackdrop = new MapBackdrop(this, DEPTH_GROUND - 2, (id, source, grid) => this.backdropFloor(id, source, grid));
    // 남의 행동 소리는 내 칸과의 거리로 줄인다(소리를 낼 때만 묻는다).
    sound.setListener(() => this.me?.tile ?? null);
    this.workFx.myId = this.session.profile.id;
    // 게임에 들어왔으니 효과음 묶음을 뒤에서 받는다(소리가 켜져 있으면 바로, 아니면 첫 입력 때).
    sound.enterGame();
    this.npcs = new NpcCrew(this, this.tags, (x, y) => this.standPoint(x, y), loadNpcContent, () => this.world, () => this.serverNow());
    this.away = new AwayCrew(this, this.tags, awayFriends, (x, y) => this.world.isWalkable(x, y), () => this.session.profile.id);
    this.residents = new ResidentCrew(
      this,
      this.tags,
      () => this.world,
      () => this.serverNow(),
      (x, y) => this.seatTakenAt(x, y),
    );
    // NPC 대화창(3단계): 업무 창 11가지의 [이야기] 단추(꾸미기 창은 openLook), 내 친밀도 받기
    const talk = () => this.talkFromWork();
    this.talkButtons = [this.office, this.shop, this.castle, this.exchange, this.coop, this.forge].map((w) => w.addTalk(talk));
    this.talkButtons.push(...this.casino.addTalk(talk));
    void this.affinity.load();
    // 하트 이벤트와 오늘의 부탁(2026-12-24): 받으면 머리 위 표시를 맞춘다
    heartBook.onChange(() => this.refreshNpcMarks());
    favorBook.onChange(() => this.refreshNpcMarks());
    moments.host = {
      available: () => !this.myMate.note && !this.inAdventure && !isRunMap(this.mapId) && !isPlainMap(this.mapId) && !this.trip,
      free: () => this.canAct && !this.npcTalk && !this.me.moving && !this.fishing.locked && !this.transit.locked && !document.hidden,
      play: (scene, valid) => this.playQuest(scene, valid),
    };
    quests.onChange(() => this.refreshNpcMarks());
    live.stock = () => this.errandStock();
    let counts = '', refresh = 0;
    const journeyStock = () => {
      if (!guestTasks.journeys.length) return;
      const next = guestTasks.journeys.flatMap(s => s.goals.map(g => {
        const n = g.kind === 'stash' ? this.economy.stashCount(g.id)
          : g.kind === 'crop' && isCropId(g.id) ? this.economy.cropCount(g.id)
          : g.kind === 'food' ? cookBook.count(g.id)
          : g.kind === 'fish' ? fishBook.get(g.id)?.count ?? 0 : g.have;
        return g.id + ':' + n;
      })).join();
      if (next === counts) return;
      counts = next;
      clearTimeout(refresh);
      refresh = window.setTimeout(() => void guestTodos(), 240);
    };
    const lastStock = new Map<string, number>();
    const stock = (initial = false) => {
      this.stockChanged();
      journeyStock();
      if (initial) lastStock.clear();
      if (!quests.book) return;
      for (const q of quests.book.active) for (const { kind, what, id } of q.goals) {
        if (kind !== 'item' || !id) continue;
        const n = what === 'stash' ? this.economy.stashCount(id)
          : what === 'crop' && isCropId(id) ? this.economy.cropCount(id)
          : what === 'goods' ? goodsCount(id)
          : what === 'food' ? cookBook.count(id) : fishBook.get(id)?.count ?? 0;
        const key = what + ':' + id;
        if (!initial && lastStock.get(key) !== n) quests.changed('item');
        lastStock.set(key, n);
      }
    };
    quests.onChange(() => stock(true));
    stock(true);
    quests.aim = (quest) => this.aimQuest(quest);
    quests.failed = () => {
      if (!this.npcTalk) this.hud.toast('저장하지 못했습니다');
    };
    this.economy.onChange(stock);
    cookBook.onChange(stock);
    fishBook.onChange(() => { stock(); quests.changed('work'); });
    quests.apply = changes => {
      const rewards = new Set<string>();
      for (const { kind, item, grade, left, left_stack, label, gain } of changes) {
        if (kind === 'crop' && isCropId(item)) this.economy.setCropCount(item, grade ?? 'normal', left, left_stack ?? null);
        if (kind === 'stash') this.economy.setStashCount(item, left);
        if (kind === 'seed' && isCropId(item)) this.economy.setSeedCount(item, left);
        if (kind === 'potion' && isPotion(item)) this.economy.setPotionCount(item, left);
        if (kind === 'fish') fishBook.setCount(item, left);
        if (kind === 'goods') goodsLeft(item, left);
        if (kind === 'food') cookBook.setCount(item, left);
        if (kind === 'affinity') this.affinity.setPoints(item, left);
        if (kind === 'decor') void cityDecor.load();
        if (label && gain) rewards.add(label + ' +' + gain);
      }
      this.questGain = [...rewards].join(' · ');
    };
    void heartBook.load();
    void favorBook.load();
    void this.aiTalk.refresh();
    this.showMap(this.mapId);
    if (this.mapId === DEFAULT_MAP || isHillMap(this.mapId)) void this.enterSigns(this.mapId);
    void this.helloFirst();
    this.market.onChange(() => this.paintTickers());
    // 모험 맵: 보스를 처음 잡아 다음 지역이 열리면 포탈을 세우고, 스텟이 바뀌면 입구 맵 포탈 이름표 색을 다시 칠한다.
    this.adventure.onChange(() => this.syncAdventurePortals());
    // 보스 마당에서 보스를 잡았으면 지역 곡으로 돌아간다(새 판이면 보스 곡으로).
    this.adventure.onChange(() => {
      if (!isBossYard(this.mapId)) return;
      if (this.bossBeatenHere()) this.watchBossBgm();
      else this.syncBgm(1);
    });
    // 모험 맵에서는 정보 칸과 내 이름표가 판 레벨이다(값이 바뀔 때만 다시 그림).
    this.adventure.onChange(() => this.refreshRunLevel());
    // 레벨 업 막대가 도는 동안 내 이름표 레벨 숫자도 정보 칸과 같은 때에 바뀌고 튄다(다른 사람 이름표는 끝 레벨만, 디자인 adventure-ui.md 15절).
    this.hud.bar.onLevel = (level, pop) => this.showAnimatedLevel(level, pop);
    this.groundUi.placeHeld = (memo) => this.placeHeldMemo(memo);
    this.groundUi.onHintClick = () => this.keys.pressWork();
    this.groundUi.onLookClick = () => {
      if (!this.canAct || this.me.moving) return;
      if (this.mine.beside) return this.mine.dig();
      if (!this.lookHere()) return;
      this.restTrail();
      if (!this.looks?.key(this.me.tile)) this.eventRoom?.look();
      this.useHintAt = 0;
    };
    this.groundUi.farm.onAction = (button) => {
      if (!this.canAct) return;
      if (button === 'action') this.farmKey();
      else if (button === 'second') this.farmBlame();
      else if (button === 'blameAll') this.farmBlameAll();
      else this.farmTend(button);
    };
    this.groundUi.farm.onSeed = (crop) => this.holdSeed(crop);
    // 미니맵을 펴거나 휴대폰 메뉴에서 열면 바로 한 번 그린다(접혀 있거나 메뉴에서 닫힌 동안은 그리지 않았다).
    this.minimap.onShown(() => {
      this.minimapEpoch++;
      this.nextMinimapAt = 0;
    });
    const { id, nickname, hp, max_hp: maxHp, skin } = this.session.profile;
    // 사람 그림(2026-12-06 캐릭터 도트 꾸미기 2단계): 꾸민 적 없으면 옛 번호를 닮은 기본 캐릭터 p0~p6(skin ?? memberOf(id)).
    // 꾸몄으면(3단계) 접속할 때 읽은 내 꾸밈 `<id>@<ver>`.
    const mine = lookCache.pick(id, skin, this.session.lookVer);
    setMyLook(mine.look ?? presetLook(presetIndex(presetKey(id, skin)), lookBody()));
    this.me = new Avatar(this, id, this.startTile(), hp, mine.key, maxHp, mine.look);
    // 남의 꾸밈을 받으면 그 사람(접속 중, 부재 중 친구)의 그림만 바꾼다.
    lookCache.onLoad((who) => this.refreshLook(who));
    if (this.mapId === 'campfire') this.me.setNight(CAMP_NIGHT_TINT);
    this.me.setMoonlight(this.daylight.moonlit);
    this.me.floorLift = this.floorLiftAt;
    this.me.walkLift = this.walkLiftAt;
    this.me.isLedge = this.isLedgeAt;
    this.me.canStand = this.petWalkable;
    this.me.sounds = (key) => sound.play(key);
    this.tags.add(id, nickname);
    this.tags.setHp(id, hp, maxHp);
    this.showLevel(id, this.level);
    // 펫 상태를 먼저 읽었으면 바로 데리고 나온다(아니면 읽은 뒤 main.ts가 부름).
    this.syncMyPet();

    this.bullets = new Bullets(this, {
      inBounds: (tx, ty) => this.world.inBounds(tx, ty),
      isSolid: (tx, ty, level) => this.world.blocksShots(tx, ty, level),
      shotFrom: (tx, ty) => ({ level: this.world.shotLevelAt(tx, ty), lift: this.world.groundLift(tx, ty) }),
      groundAt: (gx, gy) => this.world.map.hill?.groundAt(gx, gy) ?? 0,
      targets: () => this.bulletTargets(),
      onImpact: (id, dx, dy) => this.playHit(id, dx, dy),
    });

    this.range = this.add.graphics().setDepth(DEPTH_OVERLAY);
    this.marker = this.add.graphics().setDepth(DEPTH_OVERLAY);
    this.routeMarker = this.add.graphics().setDepth(DEPTH_OVERLAY);
    this.ghost = this.add
      .image(0, 0, `block-${CUBE_IDS[0]}`)
      .setOrigin(CUBE_ORIGIN_X, CUBE_ORIGIN_Y)
      .setVisible(false);
    this.floorTiles = this.add.layer().setDepth(DEPTH_FLOOR_TILE);

    const cam = this.cameras.main;
    cam.setZoom(savedZoom());
    cam.startFollow(this.me.focus, true);
    guestTasks.addEventListener('change', () => { this.updateJourney(); this.checkTrail(); });
    this.updateJourney();
    quests.onChange(() => this.checkTrail());
    quests.onChange(() => this.watchReady());
    this.watchReady();
    guestTasks.addEventListener('aim', (e) => this.aimStory((e as CustomEvent<string>).detail));
    // 건물 자료(건물 문과 방)가 맞물리는지 개발 서버에서만 본다(cityRooms.ts, cityBuildings.ts).
    if (import.meta.env.DEV) {
      const isMap = (m: string) => Object.hasOwn(MAPS, m);
      const exitsTo = (room: string) => portalsOf(room as MapId).find((p) => p.front)?.to;
      // 시작마을에서 들어가는 방(rooms/town.ts)은 마을 문(maps.ts VILLAGE_DOORS)을 센다. 주점은 도박장을 옮기지 않은 시험 모드(?down=0)에서 문이 없어도 틀린 것이 아니다.
      const townDoors = (map: string, room: string) => (map === 'plains' ? VILLAGE_DOORS.filter((d) => d.to === room).length || Number(room === 'tavern') : doorsInto(map, room));
      for (const problem of [...checkCityRooms(isMap, townDoors), ...checkCityBuildings(HILL_MAP_IDS, isMap, exitsTo)]) console.error(`[city] ${problem}`);
    }
    this.scale.on(Phaser.Scale.Events.RESIZE, () => this.fitMapBounds());
    // startFollow가 따라가는 자리를 0으로 되돌리므로, 캠프파이어 맵에서 접속했으면 다시 올린다.
    if (this.mapId === 'campfire') this.liftCampCamera();
    // 카메라가 이번 프레임의 화면 범위를 정한 직후, 그리기 전에 화면 밖 블록 덩어리를 숨기거나 보인다.
    // 도시 풍경 층도 이때 카메라 가운데에 맞춘다(움직였을 때만 숫자를 바꿈).
    cam.on(Phaser.Cameras.Scene2D.Events.FOLLOW_UPDATE, (camera: Phaser.Cameras.Scene2D.Camera) => {
      this.mapSheet.step();
      this.blockChunks.update(camera.worldView);
      this.skyline.update(camera);
      this.campSky.update(camera);
      this.advBackdrop.update(camera);
    });
    // 마우스 휠로 화면을 넓게 보거나 크게 본다(2026-11-15 사용자 요청). 도트가 뭉개지지 않게 정해 둔 단계로만 바꾸고 이 브라우저에 기억한다.
    this.input.on('wheel', (_pointer: Phaser.Input.Pointer, _objects: unknown, _dx: number, dy: number) => {
      if (dy !== 0) this.stepZoom(dy > 0 ? -1 : 1);
    });
    // 당겨 걸으며 다른 손가락으로 치거나 누를 수 있게 터치 하나를 더 받는다. 두 손가락으로 화면을 키우고 줄이지는 않는다(2026-12-30, ui/zoomLock.ts).
    this.input.addPointer(1);
    this.forge.onOre = () => void this.mine.openShop();
    if (TOUCH) this.keys.stick = this.stick = new Stick(document.getElementById('hud')!);
    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (this.pulling && pointer.wasTouch) this.touchMove(pointer);
    });

    this.input.mouse?.disableContextMenu();
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (this.groundUi.slipped(pointer.x, pointer.y)) return;
      // 맵을 옮기거나 화면이 도는 동안 댄 손가락도 끝난 뒤에 당길 수 있게 맡아 둔다.
      if (this.pulling && pointer.wasTouch && (this.traveling || this.turnMotion.busy)) this.stick?.arm(pointer);
      if (!this.canAct && !this.chat.isOpen) return;
      // 화면이 도는 동안(0.25초)에는 누른 자리가 보이는 그림과 맞지 않아 누르기를 받지 않는다(제가 정한 것).
      if (this.turnMotion.busy) return;
      if (this.fishing.press()) return;
      if (pointer.wasTouch) {
        this.touchDown(pointer);
        return;
      }
      this.updateHover();
      if (pointer.leftButtonDown()) {
        this.restTrail();
        this.dropChase();
      }
      if (pointer.rightButtonDown()) void this.collectBlock();
      else if (pointer.leftButtonDown() && !this.clickMonster() && !this.clickNpc()) {
        const at = this.pointerWorld();
        this.sameWalk = this.walksOn(at.x, at.y);
        if (!this.sameWalk && this.tapMark(at.x, at.y, false)) return;
        if (this.orchard?.click(this.me.tile, at.x, at.y) || this.clickRanch(at.x, at.y)) return;
        if (this.clickDoor(at.x, at.y) || this.tapWalkDoor(at.x, at.y, true)) return;
        // 들고 있는 블록을 놓을 수 있는 칸이면 놓기가 먼저다. 아니면 문, 문의 이름, 고리를 누른 것은 그리로 간다.
        const held = this.inventory.selectedStack;
        const placing = !isRunMap(this.mapId) && !!held && isBlockItem(held.id) && this.placementSpot(placedBlock(held.id)) !== null;
        if (!placing && (this.tapWalkDoor(at.x, at.y) || this.tapRing(at.x, at.y, false))) return;
        if (this.eventRoom) {
          const g = this.groundAtPoint(at.x, at.y);
          if (this.eventRoom.tap({ x: Math.floor(g.gx), y: Math.floor(g.gy) }, at.x, at.y)) return;
        }
        if (this.clickPet() || this.clickFriend()) return;
        // 명소와 원정의 방은 놓을 것이 없으니 바닥을 누르면 그리로 걷는다. 막힌 칸이면 가장 가까운 칸까지
        // 원정은 손으로 싸우지 않으니 무엇을 골라 두었든 걷는다
        if (isRunMap(this.mapId) || ((this.eventRoom || isLandmarkRoom(this.mapId)) && !placing && !this.inventory.selectedArm && (!held || isBlockItem(held.id)))) {
          const g = this.groundAtPoint(at.x, at.y);
          if (this.seated) this.standUp();
          this.walkFloor({ x: Math.floor(g.gx), y: Math.floor(g.gy) }, at.x, at.y);
          return;
        }
        if (!placing && !this.inventory.memoSelected && !this.inventory.selectedArm && (!held || isBlockItem(held.id)) && this.clickWorkGround(at.x, at.y)) return;
        this.useSelectedItem();
      }
    });
    this.input.on('pointerup', (pointer: Phaser.Input.Pointer) => {
      if (this.firing === pointer) this.firing = null;
      this.stick?.up(pointer);
      if (pointer.wasTouch) this.touchUp(pointer);
    });
    // 손가락이 화면 밖(창이나 버튼 위)에서 떨어지면 누르기로 치지 않는다.
    this.input.on('pointerupoutside', (pointer: Phaser.Input.Pointer) => {
      this.firing = null;
      this.stick?.up(pointer);
      this.press = null;
    });

    this.drawRange();
    void this.session.connect(this);
    if (this.me.isDown) this.goDown();
  }

  /** 저장된 자리에 건물이 들어섰다면 맵 입구에서 시작한다. */
  private startTile(): Tile {
    // 모험 맵은 늘 그 맵 입구에 선다(기획 3장 "새로고침하면 남긴 맵 입구").
    if (isAdventure(this.mapId)) return advEntry(this.mapId);
    const { x, y } = this.session.profile;
    return this.world.isWalkable(x, y) ? { x, y } : respawnTile(this.mapId);
  }

  /** 가구 그림(furniture.png와 뒷모습 furniture-back.png)을 등록하고 가구마다 그 안의 자리를 프레임으로 나눈다. 블록 id가 프레임 이름이다. */
  private furnitureTexture() {
    if (this.textures.exists('furniture')) return;
    const front = this.textures.addImage('furniture', sprite('furniture'))!;
    const back = this.textures.addImage('furniture-back', sprite('furniture-back'))!;
    for (const [id, { art }] of Object.entries(FURNITURE_BLOCKS)) {
      const [x, y, w, h] = art.frame;
      ('sheet' in art ? back : front).add(id, 0, x, y, w, h);
    }
  }

  /** public/sprites 이미지를 게임에서 쓸 수 있게 등록한다. */
  private spriteTexture(name: SpriteName) {
    if (!this.textures.exists(name)) this.textures.addImage(name, sprite(name));
    // 띠나 장으로 나눈 그림도 이름만 부르면 늘 전체다. Phaser는 처음 나눈 조각을 기본으로 삼아, 다른 맵을 거쳐 오면 소품이 잘려 보였다.
    this.textures.get(name).firstFrame = '__BASE';
    return name;
  }

  /** 맵 바닥 그림은 처음 들어갈 때 한 번만 그린다. 작업장은 길·밭고랑·물가까지 칠한 바닥이다(workGround.ts). */
  private groundTexture(id: MapId) {
    // 모험 맵 자료를 아직 못 읽었으면(읽기 실패) 빈 바닥을 따로 둔다. 읽은 뒤에 들어가면 제대로 그린다.
    // 그 맵 몬스터 그림(새 지역의 두 번째 그림)을 못 읽었을 때도 따로 둔다(몬스터 그림자가 빠진 바닥).
    const key = isAdventure(id) && !adventureMapsReady(id) ? `ground-${id}-empty` : `ground-${id}`;
    if (isAdventure(id)) this.keepAdventureGround(key);
    // 광산은 층과 화면 방향마다 따로 굽는다(game/mine.ts).
    if (id === 'mine') return this.mine.ground(mapSize(id));
    // 돌린 작업장(2026-12-06 Q/E 2부): 그 방향 바닥 그림. 돌린 채 처음 들어오면 이 프레임에 굽는다(나머지 방향은 쉬는 프레임에, enterTurnMap).
    const r = viewTurn();
    // 높낮이가 있는 맵은 회전 0도 같은 길로 굽는다(절벽을 바닥 그림과 함께 칠함, art/terrainArt.ts).
    if (TURN_WORKS.has(id) && (r || isHillMap(id) || id === 'farm')) {
      // 낚시터 배경 B: 지난번에 남긴 이 방향 바닥(배경 그림이 비침)이 있으면 그것을 쓴다(showMap이 배경 그림도 보임).
      if (hasBackdropFloor(id) && this.textures.exists(backdropTurnKey(id, r))) return backdropTurnKey(id, r);
      const turned = workGroundKey(id, r);
      if (!this.textures.exists(turned)) this.textures.addCanvas(turned, drain(this.workGroundJob(id, r)));
      return turned;
    }
    // 배경 그림 그림체로 다시 구운 바닥(backdropFloor)이 있으면 그것을 쓴다. 풀밭이 투명해 그림을 읽는 동안은 카메라 바탕색(maps.ts background, 풀밭 평균색)이 비친다.
    if (hasBackdropFloor(id) && this.textures.exists(`${key}-bd`)) return `${key}-bd`;
    // 철과 방향에 맞게 구운 마을과 바깥 땅을 한 장으로 올린다.
    if (id === DEFAULT_MAP) {
      const field = this.fieldTextureKey(r);
      if (this.textures.exists(field)) {
        this.setFieldOffset(field);
        return field;
      }
      // 작업 스레드에서 읽어 둔 그림을 FloorBaker 맨 앞으로 가져와 굽는다.
      // 첫 그리기(create)는 맵 자료를 받기 전이라 굽지 않는다. showMap이 다시 고른다.
      if (this.world) this.floorBaker.want(id, r, this.world.map.size, true);
      return '__DEFAULT';
    }
    if (!this.textures.exists(key)) {
      const map = generateMap(id);
      // 농장도 길·둑·풀밭을 칠한 바닥이다(2026-11-16 농장 꾸밈, workGround.ts).
      // 모험 맵은 그 지역 새 바닥 아틀라스로 땅 칸을 그린다(2026-11-20).
      const deco = isAdventure(id) ? decoArt(id) : null;
      // 바닥을 배경 그림 그림체로 다시 굽는 맵(낚시터)은 그림을 읽기 전까지 칸 모양 단색 바닥을 쓴다(풀밭 자리는 투명, backdropFloor).
      const canvas = hasBackdropFloor(id)
        ? paintBackdropPlaceholder(map, id as WorkId)
        : MAPS[id].work
        ? paintWorkGround(map, id as WorkId)
        : id === 'farm'
          ? paintWorkGround(map, 'farm')
          : paintGround(map, deco ? { image: deco.image, tiles: deco.meta.tiles, water: deco.water } : undefined);
      // 바깥에 풍경 그림이 이어지는 맵은 앞쪽 블록 옆면을 지운다(떠 있는 판처럼 보이지 않게, 2026-12-03).
      if (hasMapBackdrop(id)) trimGroundSides(canvas, map.size);
      // 모험 맵: 바닥 조각, 일곱 빛, 별, 보스 고리, 떠 있는 몬스터 그림자를 같은 바닥 그림에 한 번 그린다.
      const data = isAdventure(id) ? advMap(id) : undefined;
      if (data) paintAdventureGround(canvas, data, map, monstersOf(id));
      // 겨울에 쌓인 눈(2026-12-04, xmas.ts): 작업장 바닥 그림을 만들 때 한 번 칠한다(서리와 얼룩). 시작마을은 눈 덮인 들판 그림, 낚시터는 겨울 배경에서 바닥을 굽는다.
      if (SNOW_GROUND_MAPS.has(id)) paintSnowGround(canvas.getContext('2d')!, worldRect(map.size).left, map.size, snowKindOf(id, map));
      this.textures.addCanvas(key, canvas);
    }
    return key;
  }

  /**
   * 작업장 방향별 바닥 그림(2026-12-06 Q/E 2부): 칸 바닥·길·물가 무늬·눈 얼룩을 그 방향 보기로 칠한다. 여러 프레임에 나눠 굽는다(FloorBaker).
   * 배경 그림 위 바닥(낚시터)의 회전 0은 그림을 읽기 전 바닥(paintBackdropPlaceholder)이고, 다른 방향은 배경 없이 칠한 연못 바닥이다(제가 정한 것).
   */
  private *workGroundJob(id: MapId, r: number): Generator<void, HTMLCanvasElement, void> {
    const map = this.mapId === id && this.world ? this.world.map : generateMap(id);
    if (r === 0 && hasBackdropFloor(id)) {
      const canvas = paintBackdropPlaceholder(map, id as WorkId);
      if (hasMapBackdrop(id)) trimGroundSides(canvas, map.size);
      return canvas;
    }
    const canvas = yield* paintWorkGroundSteps(map, id as WorkId, r);
    // 농장은 바깥 들판이 이어져 앞쪽 블록 옆면을 지운다(2026-12-24, farmLand.ts).
    if (id === 'farm') trimGroundSides(canvas, map.size, 1);
    if (map.hill && isHillMap(id)) {
      paintHillFloor(canvas.getContext('2d')!, worldRect(map.size).left, hillMap(id), hillView(map.hill, r), SNOW_MAPS.has(id));
      yield;
    }
    // 낚시터는 회전 0이 겨울 배경 그림이라 돌린 방향 바닥에만 눈 얼룩을 얹는다(제가 정한 것).
    if ((SNOW_GROUND_MAPS.has(id) && !isField(id)) || (SNOW && hasBackdropFloor(id))) {
      // 언덕 맵은 바닥 픽셀을 다시 읽는다: 밀린 그리기를 눈 얼룩 앞에서 한 번 끝내 두어 한 프레임에 몰리지 않게 한다.
      if (map.hill) canvas.getContext('2d')!.getImageData(0, 0, 1, 1);
      yield;
      paintSnowGround(canvas.getContext('2d')!, worldRect(map.size).left, map.size, snowKindOf(id, map), r);
    }
    // 언덕(2026-12-19): 다 칠한 평평한 바닥 위에 단·절벽·비탈을 얹고, 뒤를 가리는 칸 그림을 따로 담아 둔다.
    if (map.hill && isHillMap(id)) {
      yield;
      const snow = SNOW_MAPS.has(id);
      const covers = yield* paintHillSteps(canvas, worldRect(map.size).left, hillView(map.hill, r), workShaders(id, map.size), snow, DEEP_SNOW_MAPS.has(id), hillMap(id).look, hillMap(id).outland !== undefined && !hillMap(id).outland?.sky, outlandBrim(hillMap(id), map.hill), builtCells(hillMap(id), map.size), hillMap(id).outland?.flat === true, hillMap(id).outland?.storm ? new StormWalls(hillMap(id), hillView(map.hill, r)) : null, hillMap(id).logStairs ? 'wall' : id === 'backhill' ? 'crag' : null);
      if (hillMap(id).shade) {
        yield;
        yield* shadeCovers(covers, hillMap(id), map.hill, map.size, r);
      }
      this.hills.register(id, r, covers);
    }
    return canvas;
  }

  /**
   * 바닥을 배경 그림과 같은 그림체로(2026-12-03 사용자 "바닥을 배경에 맞춤", PM 전달, 낚시터부터): 맵 바깥 풍경 그림을 읽은 뒤 굽고 바꿔 낀다.
   * 풀밭은 투명해 아래의 배경 그림이 비치고, 흙길·연못은 그 그림에서 떼어 낸 무늬다(workGround.ts BackdropFloorJob).
   * 굽기는 update에서 프레임마다 조금씩 한다(stepFloorJob). 구운 바닥은 남겨 두고(다음에 들어올 때 바로 씀), 그림을 읽기 전 바닥은 지운다.
   */
  private backdropFloor(id: MapId, source: BackdropSource, grid: { left: number; top: number; scale: number; pad: { x: number; y: number } }) {
    if (this.mapId !== id || !hasBackdropFloor(id)) return false;
    if (this.textures.exists(`ground-${id}-bd`) && this.backdropTurn?.id === id) {
      // 지난번에 구운 바닥과 무늬가 있다: 그림 원본은 더 읽지 않는다.
      // 돌린 화면(작업장 Q/E)에서는 지금 바닥 그대로 두고 회전 0으로 돌아올 때 바꿔 낀다(applyWorkGround).
      if (viewTurn() === 0) {
        this.swapGround(`ground-${id}-bd`);
        this.applyBackdropFilter();
      }
      this.backdropTurnReady(id);
      return false;
    }
    // 무늬를 다 뗄 때까지 배경 그림 원본을 읽는다(stepFloorJob이 다 읽으면 닫음).
    if (this.floorJob?.id === id) return true;
    this.floorJob = { id, job: new BackdropFloorJob(this.world.map, id as WorkId, source, grid), started: performance.now() };
    return true;
  }

  /** 낚시터 배경 B를 쓸 수 있는지: 회전 0 바닥을 구우며 무늬를 다 뗐다(그 전에는 돌린 방향은 칠한 바닥이고 배경 그림을 숨김). */
  private backdropTurnOn(id: MapId) {
    return this.mapId === id && this.backdropTurn?.id === id;
  }

  /** 배경 B: 방향 r 바닥을 굽는 일(FloorBaker). 다 구우면 잘라 낸 자리를 groundOffsets에 적는다. */
  private backdropTurnJob(r: number) {
    const turn = this.backdropTurn!;
    const key = backdropTurnKey(turn.id, r);
    return paintBackdropTurn(this.world.map, turn.shaders, turn.frame, r, (x, y, scale) => this.groundOffsets.set(key, { x, y, scale }));
  }

  /**
   * 배경 B를 쓸 수 있게 됐을 때: 돌린 채면 지금 방향 바닥을 먼저 굽고 다 되면 바꿔 낀다(floorBaked). 기다리는 회전이 있으면 그 방향부터 굽는다.
   */
  private backdropTurnReady(id: MapId) {
    if (this.mapId !== id || this.traveling) return;
    const pending = this.turnPending;
    if (pending) {
      this.floorBaked(id, pending.r);
      return;
    }
    const r = viewTurn();
    if (this.floorBaker.want(id, r, this.world.map.size, r !== 0)) this.floorBaked(id, r);
  }

  /** 배경 그림과 그 그림 격자로 구운 바닥의 거르기를 화면 배율에 맞춘다(mapBackdrop.ts setBackdropFilter). 배율을 바꿀 때와 그림·바닥을 깔 때. */
  private applyBackdropFilter() {
    this.workBackdrop.applyFilter();
    const key = this.ground.texture.key;
    const at = this.groundOffsets.get(key);
    if (at && at.scale !== 1) setBackdropFilter(this.ground.texture, this.cameras.main.zoom * at.scale);
  }

  /** 배경 위 바닥 굽기를 한 프레임 몫(약 6ms) 한다. 다 구운 다음 프레임에 텍스처로 올려 바꿔 낀다. */
  private stepFloorJob() {
    const work = this.floorJob;
    if (!work) return;
    if (this.mapId !== work.id) {
      this.floorJob = null;
      return;
    }
    const { job } = work;
    if (!job.canvas) {
      job.step(FLOOR_JOB_BUDGET_MS);
      // 무늬를 다 뗐으면 배경 그림 원본은 더 읽지 않는다(띠 텍스처는 이미 GPU에 있음, 4K면 약 33MB를 아낌).
      if (job.sourceDone) this.workBackdrop.releaseSource();
      return;
    }
    // 다 구운 바닥은 ImageBitmap(위아래를 뒤집어, adventureBackdrop.ts decodeBackdrop과 같은 규칙)으로 바꿔 다음 프레임에 올린다:
    // 캔버스를 그대로 올리면 한 프레임이 20ms 넘게 멈췄다(2026-12-03 GT 730, 4K 격자 바닥 1347×1433). 바꾸지 못하는 브라우저는 캔버스 그대로.
    if (work.upload === undefined) {
      work.upload = null;
      const canvas = job.canvas;
      bitmapFlipWorks()
        .then((ok): Promise<ImageBitmap | HTMLCanvasElement> | HTMLCanvasElement => (ok ? createImageBitmap(canvas, { imageOrientation: 'flipY' }) : canvas))
        .catch((): HTMLCanvasElement => canvas)
        .then((image: ImageBitmap | HTMLCanvasElement) => {
          if (this.floorJob === work) work.upload = image;
          else if (image instanceof ImageBitmap) image.close();
        });
      return;
    }
    if (!work.upload) return;
    const started = performance.now();
    const key = `ground-${work.id}-bd`;
    // 배경 그림과 같은 격자·배율이고 같은 거르기로 키운다(applyBackdropFilter): 흙길·연못 픽셀이 둘레 풀밭 픽셀과 같은 크기로 보인다.
    // ImageBitmap은 닫지 않는다(WebGL 문맥을 되찾을 때 Phaser가 다시 올림, 캔버스로 둘 때와 같은 메모리).
    if (work.upload instanceof HTMLCanvasElement) this.textures.addCanvas(key, work.upload);
    else this.textures.addImage(key, work.upload as unknown as HTMLImageElement);
    this.groundOffsets.set(key, { x: job.x, y: job.y, scale: job.scale });
    if (viewTurn() === 0) {
      this.swapGround(key);
      this.applyBackdropFilter();
    }
    this.floorStats = {
      wallMs: performance.now() - work.started,
      readMs: job.readMs,
      paintMs: job.paintMs,
      uploadMs: performance.now() - started,
      frames: job.frames + 1,
      maxStepMs: job.maxStepMs,
    };
    this.floorJob = null;
    if (job.shaders) {
      this.backdropTurn = { id: work.id, shaders: job.shaders, frame: job.frame };
      this.backdropTurnReady(work.id);
    }
  }

  /** 지금 바닥 그림을 key로 바꾸고 예전 것은 지운다(배경 위 바닥으로 바꿀 때). */
  private swapGround(key: string) {
    const old = this.ground.texture.key;
    if (old === key) return;
    const at = this.groundOffsets.get(key);
    this.ground.setTexture(key).setPosition(at ? at.x : worldRect(this.world.map.size).left, at ? at.y : 0).setScale(at?.scale ?? 1);
    if (this.textures.exists(old)) this.textures.remove(old);
  }

  /** 모험 바닥 그림: 이번 것을 맨 앞에 두고 ADV_GROUND_KEEP을 넘는 오래된 것은 지운다(지금 바닥 그림이 쓰는 앞 맵 것은 둘째라 남음). */
  private keepAdventureGround(key: string) {
    this.advGrounds = [key, ...this.advGrounds.filter((k) => k !== key)];
    for (const old of this.advGrounds.splice(ADV_GROUND_KEEP)) if (this.textures.exists(old)) this.textures.remove(old);
  }

  /** Infernus 조각 묶음 그림(2026-11-18). 고해상도 그림을 반으로 줄인 것이라 이 텍스처만 부드럽게 늘린다(PM 제안). */
  private infernusTexture() {
    const art = infernus();
    if (!art) return null;
    if (!this.textures.exists('infernus')) {
      const texture = this.textures.addImage('infernus', art.pieces)!;
      for (const [name, f] of Object.entries(art.meta.props)) texture.add(name, 0, f.x, f.y, f.w, f.h);
      texture.setFilter(Phaser.Textures.FilterMode.LINEAR);
    }
    return art;
  }

  /** 모험 맵의 Infernus 조각을 세운다. (x, y)가 맨 앞 칸이고, 그림 안 (ax, ay)를 그 칸 가운데에 맞춘다. */
  private showPieces(map: GameMap) {
    this.showDecoPieces(map);
    const art = map.pieces.length ? this.infernusTexture() : null;
    if (!art) return;
    for (const { id, x, y } of map.pieces) {
      const f = art.meta.props[id];
      const c = tileCenter(x, y);
      const image = this.add.image(c.x, c.y, 'infernus', id).setOrigin(f.ax / f.w, f.ay / f.h).setDepth(depthOf(x, y));
      this.mapImages.push(image);
      // 막는 칸이 있는 조각은 내 캐릭터를 가리면 반투명해진다(나무와 같음). 떠 있는 섬(fp 0)은 허공 위라 넣지 않는다.
      if (f.fp > 0) this.covers.add([image]);
    }
  }

  /**
   * 모험 맵 새 꾸밈 조각(2026-11-20, 디자인 세션 adventure-deco.md). 지역 아틀라스를 텍스처 하나(deco-<지역>)로 올리고 조각마다 그림 하나를 세운다.
   * 도트 그림이라 기본(NEAREST) 필터. 다른 지역 아틀라스 텍스처는 지운다(한 번에 하나, GPU 많아야 383KB). 움직이지 않아 매 프레임 일은 없고,
   * 블록처럼 덩어리(BlockChunks)에 넣어 화면 밖 조각은 표시 목록에서 뺀다(얽힌 숲 미로 벽 369개). 막는 조각은 내 캐릭터를 가리면 반투명.
   * 밝기를 구운 아틀라스(2026-11-22, canvas)는 addCanvas로, 숫자가 없는 지역(원본 그림)은 addImage로 올린다.
   */
  private showDecoPieces(map: GameMap) {
    const art = isAdventure(this.mapId) ? decoArt(this.mapId) : null;
    // 지역 몬스터 그림도 이 맵 지역과 바로 앞 지역 것만 남기고 그 텍스처만 둔다(2026-12-03, adventureMaps trimMonsterSheets).
    const monsters = trimMonsterSheets(this.mapId);
    for (const key of this.textures.getTextureKeys()) {
      if (key.startsWith('deco-') && key !== art?.key) this.textures.remove(key);
      else if (key.startsWith('adv-monsters-') && !monsters.has(key)) this.textures.remove(key);
    }
    if (!art || !map.decoPieces.length) return;
    if (!this.textures.exists(art.key)) {
      const texture =
        art.image instanceof HTMLCanvasElement ? this.textures.addCanvas(art.key, art.image)! : this.textures.addImage(art.key, art.image)!;
      for (const [id, f] of Object.entries(art.meta.props)) texture.add(id, 0, f.x, f.y, f.w, f.h);
    }
    for (const { id, x, y } of map.decoPieces) {
      const f = art.meta.props[id];
      const c = tileCenter(x, y);
      const image = this.add.image(c.x, c.y, art.key, id).setOrigin(f.ax / f.w, f.ay / f.h).setDepth(depthOf(x, y));
      this.mapImages.push(image);
      if (f.fp > 0) this.covers.add([image]);
      this.blockChunks.add(image, x, y);
    }
  }

  /**
   * 모험 맵 등불(2026-11-24 사용자 "모험맵에도 디자인적인 요소를 위해 가로등을 통해서 맵 분위기 있게 밝히는 것도 좋다", 디자인 세션 4 adv-lights.md 8절):
   * 지역마다 한 종류의 등불 그림을 맵 자료의 칸에 세우고(꾸밈 조각과 같은 깊이·가림·화면 밖 덩어리), 웅덩이와 빛무리를 가산으로 얹는다.
   * 덮개를 더하지 않아 화면이 어두워지지 않는다. 빛무리는 모두 한 깊이(이름표 바로 아래)에 모아 가산 전환이 프레임마다 두 번뿐이다.
   * 매 프레임 하는 일은 없다(깜빡임은 등 빛 타이머 0.1초). 등불 그림은 지역 밝기를 굽지 않는다(밝힌 바닥에 맞춰 그림).
   */
  private showAdvLamps(id: MapId) {
    const lamps = advLamps(id);
    const sheet = advLampFrames();
    if (!lamps || !sheet) return;
    if (!this.textures.exists(ADV_LAMPS_TEXTURE)) {
      const texture = this.textures.addImage(ADV_LAMPS_TEXTURE, sheet.image)!;
      for (const [name, f] of Object.entries(sheet.frames)) texture.add(name, 0, f.x, f.y, f.w, f.h);
    }
    const { frame: f } = lamps;
    for (const [x, y, flip] of lamps.spots) {
      const c = tileCenter(x, y);
      const image = this.add
        .image(c.x, c.y, ADV_LAMPS_TEXTURE, lamps.id)
        .setOrigin((flip ? f.w - f.ax : f.ax) / f.w, f.ay / f.h)
        .setFlipX(flip === 1)
        .setDepth(depthOf(x, y));
      this.mapImages.push(image);
      this.covers.add([image]);
      this.blockChunks.add(image, x, y);
    }
    // 빛 텍스처는 지역 것 하나만 둔다(지역을 옮기면 앞 것을 지움). glows.enter가 앞 맵 빛 이미지를 이미 지웠다.
    const key = `adv-glow-${lamps.id}`;
    for (const other of this.textures.getTextureKeys()) if (other.startsWith('adv-glow-') && other !== key) this.textures.remove(other);
    for (const { image, x, y } of this.glows.addAdventureLamps(key, lamps.look, lamps.spots, f, DEPTH_DAYLIGHT - 2)) this.blockChunks.add(image, x, y);
  }

  private portalTexture(portal: Portal, frame: number) {
    const key = `portal-${portalColor(portal)}-${frame}`;
    if (!this.textures.exists(key)) this.textures.addCanvas(key, paintPortal(portalColor(portal), frame).canvas);
    return key;
  }

  /** 칸 가운데의 땅 점(언덕 맵은 그 칸 땅 높이만큼 위). 맵 그림을 세우는 자리다. */
  private standPoint(x: number, y: number) {
    const c = tileCenter(x, y);
    c.y -= this.world.groundLift(x, y);
    return c;
  }

  /** 칸 (x, y)에 서 있는 그림을 놓는다. 맵을 옮기면 지워진다. */
  private addMapArt(key: string, paint: () => Art, x: number, y: number) {
    let art = this.paintedArt.get(key);
    if (!art) {
      art = paint();
      this.paintedArt.set(key, art);
      this.textures.addCanvas(key, art.canvas);
    }
    const c = this.standPoint(x, y);
    const image = this.add
      .image(c.x, c.y, key)
      .setOrigin(art.ax / art.canvas.width, art.ay / art.canvas.height)
      .setDepth(depthOf(x, y));
    this.mapImages.push(image);
    return image;
  }

  /** 땅에 닿는 지점을 칸 (x, y)에 맞춰 이미지를 세운다. */
  private addSprite(name: SpriteName, x: number, y: number, leaf?: Leaf) {
    const key = leaf ? this.leafTexture(name, leaf) : this.spriteTexture(name);
    const image = sprite(name);
    const foot = leaf ? leafFoot(name, leaf) : groundPoint(name);
    const c = this.standPoint(x, y);
    // 프레임을 적지 않으면 Phaser는 시작마을이 먼저 잘라 둔 세로 띠(strip-0)를 집어 그림이 반만 나온다.
    const placed = this.add
      .image(c.x, c.y, key, '__BASE')
      .setOrigin(foot.x / image.width, foot.y / image.height)
      .setDepth(depthOf(x, y));
    // 단풍나무는 같은 그림이 많이 서므로 칸마다 좌우를 섞는다.
    if (leaf && (x * 7 + y * 11 + x * y) & 1) placed.setFlipX(true).setOrigin(1 - placed.originX, placed.originY);
    this.mapImages.push(placed);
    this.covers.add([placed]);
    return placed;
  }

  /** 잎을 가을 빛깔로 바꾼 나무 그림(art/mapleLeaf.ts). 그림과 빛깔마다 한 번 만든다. */
  private leafTexture(name: SpriteName, leaf: Leaf) {
    const key = leafKey(name, leaf);
    if (!this.textures.exists(key)) this.textures.addCanvas(key, leafArt(name, leaf));
    return key;
  }

  /** 한 칸 소품 그림을 지금 보기 방향의 앞·뒷모습과 좌우로 바꾼다(땅 점은 그 그림의 땅 점, 뒤집으면 거울 자리). 눈 사본은 applyTurn의 capSnow가 다시 입힌다. */
  private faceTree(image: Phaser.GameObjects.Image, name: SpriteName, bench = -1) {
    // 시작마을 벤치는 벤치마다 보는 쪽이 다르다(2026-12-24, townPlan.ts TOWN_BENCHES의 f).
    const art = bench >= 0 ? benchArt(bench, viewTurn()) : propArt(name, 1, 1);
    this.spriteTexture(art.name);
    const { width, height } = sprite(art.name);
    const foot = groundPoint(art.name);
    if (image.texture.key !== art.name) image.setTexture(art.name, '__BASE');
    image.setOrigin((art.flip ? width - foot.x : foot.x) / width, foot.y / height).setFlipX(art.flip);
  }

  /** 덤불이나 바위처럼 칸 위에 서 있는 타일을 놓는다. */
  private addTileProp(tile: number, x: number, y: number) {
    const corner = gridToWorld(x, y);
    const top = corner.y - this.world.map.floorTop - DECOR_LIFT;
    const image = this.add.image(corner.x, top, 'tiles', tile).setOrigin(0.5, 0).setDepth(depthOf(x, y));
    this.mapImages.push(image);
    // 돌리는 맵(시작마을 2026-12-06 3단계): 칸 가운데에서 반 칸 위(회전 0의 위 꼭짓점)에 다시 놓고, 도는 동안은 칸 가운데를 따라간다.
    if (!turnMap(this.mapId)) return;
    const place = () => {
      const c = tileCenter(x, y);
      image.setPosition(c.x, c.y - TILE_H / 2 - this.world.map.floorTop - DECOR_LIFT).setDepth(depthOf(x, y));
    };
    if (viewTurn()) place();
    this.viewRelayout.push(place);
    this.turnRigs.set(image, () => ({ kind: 'stand', obj: image, at: tileCenter(x, y) }));
  }

  /** 땅 칸 (gx, gy)에서 lift 위에 단 이름표: 화면을 돌리면 다시 놓고, 도는 동안은 그 땅 점을 따라간다(시작마을 캠프파이어 이름표). */
  private anchorGroundTag(tag: string, gx: number, gy: number, lift: number) {
    const sign = this.signs.find((s) => s.tag === tag);
    if (!sign) return;
    const place = () => {
      const at = gridToWorld(gx, gy);
      sign.x = at.x;
      sign.y = at.y - lift;
    };
    if (viewTurn()) place();
    this.viewRelayout.push(place);
    this.signBases.set(tag, () => gridToWorld(gx, gy));
  }

  /**
   * 시작마을 건물·소품 하나(2026-12-06 화면 회전 3단계): 네 방향 그림 띠(showTurnProp)와 방향마다 다시 놓는 이름표·굴뚝 연기·문 표시·트리 빛.
   * - 이름표: 새 건물 그림은 VILLAGE_ART 자리(지붕 위 가운데, 성은 문 높이쯤), 소품(우체통·트리)은 PLAIN_SIGNS 자리. 어느 방향에서나 보인다.
   * - 문: 문 표시(알파 0, 누르는 자리)와 여닫힘 그림 조각(doors/village-doors, 2026-12-07 시작마을 후속). 문 칸 변이 화면 앞쪽인 두 방향에서만 보이고,
   *   기본 그림 방향은 그대로, 다른 한 방향(기본 그림의 좌우 거울 그림)은 같은 장을 뒤집어 거울 자리에 얹는다. 조각은 그 방향 건물 띠에 맞춰 잘라
   *   띠 깊이 + 0.001에 두고 띠와 같은 덮개에 넣는다. 조각 물체는 처음에 세 개 만들어 두고 다시 쓴다(도는 동안 따라 움직이게 turnRigs에 둠).
   */
  private showVillageBuilding(building: Building, xmasVillage: boolean, spec?: BuildingSpec) {
    const { sprite: name, x, y, w, d } = building;
    const center = () => gridToWorld(x + w / 2, y + d / 2);
    // 언덕 방식 맵의 건물(2026-12-24 건물 틀)은 spec이 시작마을 고정 자료(VILLAGE_DOORS·VILLAGE_ART·PLAIN_SIGNS)를 대신한다.
    const door = spec ? spec.door : VILLAGE_DOORS.find((v) => v.building.sprite === name && v.building.x === x && v.building.y === y);
    const artOf = (art: string) => (spec ? spec.art(art) : VILLAGE_ART[art]);
    // 여닫힘 그림이 없는 문(단독주택, 2026-12-18)은 문 표시만 두고 그림 조각은 만들지 않는다.
    const sheet = door?.frame ? this.spriteTexture((door.sheet ?? 'doors/village-doors') as SpriteName) : null;
    // 문 그림 조각(문 폭 31px 이하라 16px 띠 세 개를 넘지 않는다)
    const pieces: Phaser.GameObjects.Image[] = [];
    if (sheet) {
      for (let i = 0; i < 3; i++) {
        const piece = this.add.image(0, 0, sheet).setOrigin(0, 0).setVisible(false);
        pieces.push(piece);
        this.mapImages.push(piece);
        this.viewCovers.push(piece);
        this.turnRigs.set(piece, () => ({ kind: 'stand', obj: piece, at: center() }));
      }
    }
    // 지울 수 있는 마을 소품(2026-12-13, townDecor.ts): 지우면 띠를 모두 거두고 미리 만드는 방향 그림에서도 뺀다.
    const town = spec ? undefined : TOWN_DECOR.get(decorKey(x, y));
    const decor = town?.kind === 'prop' && town.sprite === name ? town : undefined;
    const { art, strips, relay } = this.showTurnProp(building, pieces, decor ? () => isDecorGone(decor.key) : undefined);
    if (decor) {
      this.decorViews.set(decor.key, {
        images: () => strips,
        hide: () => {
          relay();
          this.turnProps = this.turnProps.filter((spot) => spot !== building);
        },
      });
    }
    if (!spec && name === VILLAGE_MAILBOX.sprite) this.mailboxStrips = strips;
    const plain = spec ? undefined : PLAIN_SIGNS[name];
    const label = spec ? spec.name : name === CASTLE.sprite ? CASTLE.name : name === SHOP.sprite ? SHOP.name : name === EXCHANGE.sprite ? EXCHANGE.name : plain?.name;
    let sign: Sign | undefined;
    if (label) {
      const tag = `sign-${label}`;
      this.addSign(label, 0, 0);
      if (plain?.hang) this.tags.hang(tag);
      sign = this.signs.find((s) => s.tag === tag);
      this.signBases.set(tag, center);
      if (NEAR_ONLY.some((id) => MAPS[id].name === label)) {
        this.nearOnly.push({ tag, name: label, x, y, w, d });
        this.tags.ignoreRange(tag);
        this.tags.setHidden(tag, true);
      }
    }
    const smoke = artOf(name)?.chimney ? this.showChimneySmoke(0, 0, { x: 0, y: 0 }) : null;
    if (smoke) this.turnRigs.set(smoke, () => ({ kind: 'stand', obj: smoke, at: center() }));
    let glow: Phaser.GameObjects.Image | null = null;
    let lights: Phaser.GameObjects.Image | null = null;
    if (xmasVillage && name === XMAS_TREE.sprite) {
      const now = art();
      this.addXmasGlow(name, now.left, now.top);
      glow = this.xmasGlows[this.xmasGlows.length - 1] ?? null;
      const tree = glow;
      if (tree) this.turnRigs.set(tree, () => ({ kind: 'stand', obj: tree, at: center() }));
    }
    const portals = door ? this.world.portals.filter((p) => p.door && p.to === door.to) : [];
    let mark: Phaser.GameObjects.Image | null = null;
    const face = { frame: 'l' };
    /** 지금 방향의 문 조각: 문 그림 안 열(cut)과 폭, 뒤집기. 문이 안 보이는 방향이면 빈 배열 */
    let cuts: { cut: number; width: number }[] = [];
    let walk: WalkDoor | null = null;
    const paintDoor = () => {
      const frame = door?.frame;
      const row = door?.row;
      if (!door || !frame || row === undefined || !sheet) return;
      const texture = this.textures.get(sheet);
      const f = walk?.shown ?? 0;
      cuts.forEach(({ cut, width }, i) => {
        const key = `${door.to}:${f}:${cut}:${width}`;
        if (!texture.has(key)) texture.add(key, 0, f * frame.w + cut, row, width, frame.h);
        if (pieces[i].frame.name !== key) pieces[i].setFrame(key);
      });
    };
    if (portals.length) {
      if (!this.textures.exists(DOOR_MARK.key)) {
        const texture = this.textures.addCanvas(DOOR_MARK.key, paintDoorMark())!;
        texture.add('l', 0, 0, 0, DOOR_MARK.w, DOOR_MARK.h);
        texture.add('r', 0, DOOR_MARK.w, 0, DOOR_MARK.w, DOOR_MARK.h);
      }
      mark = this.add.image(0, 0, DOOR_MARK.key, 'l').setOrigin(0, 0).setAlpha(0);
      this.mapImages.push(mark);
      walk = new WalkDoor([mark], portals, () => face.frame, DOOR_MARK);
      walk.decor = paintDoor;
      this.walkDoors.push(walk);
      this.doorSigns.push({ tag: sign?.tag, door: walk, base: building });
    }
    const place = () => {
      const now = art();
      // 자리를 적지 않은 언덕 맵 건물의 이름표는 그림 위 가운데에 단다.
      const spot = artOf(now.name)?.sign ?? plain ?? (spec ? { x: sprite(now.name).width / 2, y: 4 } : undefined);
      if (sign && spot) {
        sign.x = now.left + spot.x;
        sign.y = now.top + spot.y;
      }
      if (smoke) {
        const chimney = artOf(now.name)?.chimney;
        const n = this.world.map.size;
        smoke.setVisible(chimney !== undefined);
        if (chimney) smoke.setPosition(now.left + chimney.x, now.top + chimney.y).setDepth(Math.max(depthOf(0, 0), depthOf(n, 0), depthOf(0, n), depthOf(n, n)));
      }
      if (glow) {
        glow.setPosition(now.left, now.top);
        this.xmasTreeAt = { x: now.left, y: now.top };
      }
      // 크리스마스 건물 처마 전구 밤 빛(2026-12-07): 지금 방향 그림의 빛 그림을 그 그림 자리에 둔다(거울 방향은 뒤집음). 처음 만든 뒤에는 그림만 바꾼다.
      const cap = xmasVillage ? villageCap(now.name) : null;
      if (cap && hasSprite(cap.glow)) {
        if (!lights) {
          const made = this.addXmasGlow(cap.glow, 0, 0);
          this.turnRigs.set(made, () => ({ kind: 'stand', obj: made, at: center() }));
          lights = made;
        }
        if (lights.texture.key !== cap.glow) lights.setTexture(this.spriteTexture(cap.glow));
        lights.setPosition(now.left, now.top).setFlipX(cap.flip !== now.flip).setVisible(true);
      } else lights?.setVisible(false);
      if (mark) {
        // 문 칸과 문 앞 칸 사이 변(바깥쪽 법선 n). 그 변이 화면 앞쪽이면 보인다.
        const p = portals[0];
        const n = { dx: Math.sign(p.landing.x - p.x), dy: Math.sign(p.landing.y - p.y) };
        const ex = n.dx > 0 ? p.x + 1 : p.x;
        const ey = n.dy > 0 ? p.y + 1 : p.y;
        const a = gridToWorld(ex, ey);
        const b = n.dx ? gridToWorld(ex, ey + 1) : gridToWorld(ex + 1, ey);
        const v = viewDir(n.dx, n.dy);
        const [l, r] = a.x < b.x ? [a, b] : [b, a];
        face.frame = r.y > l.y ? 'l' : 'r';
        const seen = v.dx > 0 || v.dy > 0;
        // 그려진 문이 칸 가운데에서 벗어난 건물(door.nudge): 변을 따라 그만큼 옮긴다(변은 가로 16px에 세로 8px).
        const slide = door?.nudge ?? 0;
        mark
          .setFrame(face.frame)
          .setPosition(l.x + Math.sign(b.x - a.x) * slide, Math.min(a.y, b.y) + (slide * Math.sign(b.y - a.y)) / 2 - DOOR_MARK.lift - (spec ? this.world.groundLift(p.landing.x, p.landing.y) : 0))
          .setVisible(seen || isLandmarkRoom(p.to))
          // 앞뒤도 비낀 만큼 옮긴다. 문 칸에 두면 비낀 쪽의 제 벽이 문을 가린 것이 되어 건물이 통째로 비친다(keepViewClear).
          .setDepth(Math.max(depthOf(p.landing.x, p.landing.y), depthOf(p.landing.x + (n.dx ? 0 : slide / 16), p.landing.y + (n.dx ? slide / 16 : 0))) - 1);
        // 높은 건물은 지붕이 화면 밖으로 나가므로 문 위에 이름을 단다.
        if (sign && isLandmarkRoom(p.to)) {
          sign.x = mark.x + DOOR_MARK.w / 2;
          sign.y = mark.y - 36;
        }
        cuts = [];
        if (door?.frame && door.art && seen) {
          // 기본 그림이 아니면(또는 기본 그림을 뒤집어 쓰면) 거울 그림이라 문 장도 뒤집어 거울 자리에 둔다.
          const mirrored = (now.name !== name) !== now.flip;
          const fw = door.frame.w;
          const dx0 = now.left + (mirrored ? sprite(now.name).width - door.art.x - fw : door.art.x);
          for (const strip of strips) {
            const from = Math.max(strip.x, dx0);
            const to = Math.min(strip.x + strip.width, dx0 + fw);
            if (to <= from || cuts.length === pieces.length) continue;
            const width = to - from;
            const offset = from - dx0;
            pieces[cuts.length]
              .setPosition(from, now.top + door.art.y)
              .setDepth(strip.depth + 0.001)
              .setFlipX(mirrored)
              .setVisible(true);
            cuts.push({ cut: mirrored ? fw - offset - width : offset, width });
          }
        }
        pieces.forEach((piece, i) => {
          if (i >= cuts.length) piece.setVisible(false);
        });
        paintDoor();
      }
    };
    place();
    this.viewRelayout.push(place);
  }

  private showSpots(id: MapId) {
    const trees: SpriteName[] = ['oaktree', 'pinetree', 'firtree'];
    this.world.map.spots.forEach((spot, i) => {
      let image: Phaser.GameObjects.Image | undefined;
      if (id === 'quarry') image = this.addMapArt(`rock-${i % 3}`, () => paintRock(i % 3), spot.x, spot.y);
      if (id === 'fishing') image = this.addMapArt('bobber', paintBobber, spot.x, spot.y);
      if (id === 'logging') image = this.addSprite(trees[i % trees.length], spot.x, spot.y);
      if (id === 'gathering') image = this.addCrops(spot);
      if (!image) return;
      this.spotImages.set(`${spot.x},${spot.y}`, image);
      // 돌릴 수 있는 작업장(2026-12-06 Q/E 2부): 화면을 돌리면 칸 가운데 자리와 깊이를 다시 맞추고, 도는 동안은 칸 가운데 땅 점을 따라간다.
      if (!TURN_WORKS.has(id)) return;
      const placed = image;
      this.anchorToCell(placed, spot.x, spot.y);
      this.turnRigs.set(placed, () => ({ kind: 'stand', obj: placed, at: tileCenter(spot.x, spot.y) }));
    });
  }

  /** 작물 밭은 자원 칸을 가운데에 두고 그린다. */
  private addCrops({ x, y }: Tile) {
    this.spriteTexture('crops');
    const image = sprite('crops');
    const c = tileCenter(x, y);
    const placed = this.add
      .image(c.x, c.y, 'crops')
      .setOrigin(CROPS_CENTER.x / image.width, CROPS_CENTER.y / image.height)
      .setDepth(depthOf(x, y));
    this.mapImages.push(placed);
    this.covers.add([placed]);
    return placed;
  }

  /**
   * 건물은 여러 칸을 차지해서 깊이 값 하나로는 앞뒤를 가릴 수 없다.
   * 화면 세로줄 단위로 잘라 줄마다 가장 앞쪽 칸의 깊이를 준다.
   * 마을 건물 출입문(door, 2026-11-28)은 문 그림도 같은 띠로 잘라 그 띠 깊이 + 0.001에 두고, 건물과 같이 반투명해지게 같은 덮개(covers)에 넣는다.
   */
  private showBuilding({ sprite: name, x, y, w, d }: Building, door?: VillageDoor) {
    if (turnMap(this.mapId)) return this.showTurnProp({ sprite: name, x, y, w, d });
    this.spriteTexture(name);
    const image = sprite(name);
    const texture = this.textures.get(name);
    const stripW = TILE_W / 2;
    /** 그림 안에서 건물 바닥의 왼쪽 끝 위치. 그림이 바닥보다 넓으면 가운데를 맞춘다. */
    const baseLeft = Math.floor((image.width - (w + d) * stripW) / 2);
    const left = gridToWorld(x, y + d).x - baseLeft;
    const top = gridToWorld(x + w, y + d).y - groundPoint(name).y;

    const frontmost = (column: number) => {
      const c = Math.max(-d, Math.min(w - 1, column));
      let best = 0;
      for (let j = 0; j < d; j++) {
        for (let i = 0; i < w; i++) {
          if (i - j === c || i - j === c + 1) best = Math.max(best, i + j);
        }
      }
      return best;
    };

    const strips: Phaser.GameObjects.Image[] = [];
    const doorPieces: Phaser.GameObjects.Image[] = [];
    for (let edge = (baseLeft % stripW) - stripW; edge < image.width; edge += stripW) {
      const sx = Math.max(edge, 0);
      const width = Math.min(edge + stripW, image.width) - sx;
      if (width <= 0) continue;
      const stripName = `strip-${sx}`;
      if (!texture.has(stripName)) texture.add(stripName, 0, sx, 0, width, image.height);
      const column = Math.round((edge - baseLeft) / stripW) - d;
      const depth = depthOf(x + frontmost(column), y);
      strips.push(this.add.image(left + sx, top, name, stripName).setOrigin(0, 0).setDepth(depth));
      if (door) {
        const piece = this.addDoorPiece(door, left, top, sx, width, depth + 0.001);
        if (piece) doorPieces.push(piece);
      }
    }
    this.mapImages.push(...strips, ...doorPieces);
    this.covers.add([...strips, ...doorPieces]);
    return { left, top, doorPieces, art: () => ({ name, left, top }) };
  }

  private showOrrery(base: Building) {
    const rings = this.add.image(0, 0, this.spriteTexture('land/st-orrery-rings'));
    const { art, strips } = this.showTurnProp(base, [rings]);
    const center = () => gridToWorld(base.x + base.w / 2, base.y + base.d / 2);
    const place = () => {
      const { left, top } = art();
      rings.setPosition(left + 38, top - 3).setDepth(Math.max(...strips.map((s) => s.depth)) + 0.01);
    };
    place();
    this.mapImages.push(rings);
    this.viewCovers.push(rings);
    this.viewRelayout.push(place);
    this.turnRigs.set(rings, () => ({ kind: 'stand', obj: rings, at: center() }));
    const spin = this.time.addEvent({ delay: 125, loop: true, callback: () => { rings.angle += 2; } });
    rings.once('destroy', () => spin.remove());
  }

  /**
   * 돌릴 수 있는 건물 안 층의 소품(2026-12-06 Q/E 1.5단계): showBuilding과 같은 세로 띠를 보기 좌표로 자르고(interiorTurn.ts propStrips),
   * 화면을 돌리면 같은 그림 물체에 그림·프레임·자리·깊이·좌우만 바꿔 끼운다(띠 수가 달라지면 더하거나 지움). 회전 0이면 showBuilding과 같은 그림이다.
   * extras(시작마을 건물 문 조각, 2026-12-07)는 띠와 같은 덮개에 넣어 함께 흐려지고 함께 반투명하게 남는다. 자리는 부른 쪽이 정한다.
   */
  private showTurnProp(spot: Building, extras: readonly Phaser.GameObjects.Image[] = [], gone?: () => boolean, big?: () => number) {
    this.turnProps.push(spot);
    const strips: Phaser.GameObjects.Image[] = [];
    /** 덮개 한 묶음(띠 + extras). 띠 수가 바뀌면 다시 채운다(CoverFader는 이 배열을 그대로 들고 있다). */
    const group: Phaser.GameObjects.Image[] = [];
    // 작업장 맵 가장자리 줄에 선 소품(채석장 바위 벽): 그 변의 바깥 방향. 돌려서 앞 변이 되면 반투명하게 둔다(2026-12-06 Q/E 2부).
    // 언덕 맵은 길 끝과 포탈을 가리지 않게 자료에서 자리를 잡으므로 그대로 둔다(나를 가릴 때만 CoverFader가 흐린다).
    const size = this.world.map.size;
    const out = !TURN_WORKS.has(this.mapId) || isHillMap(this.mapId)
      ? null
      : spot.y === 0
        ? { dx: 0, dy: -1 }
        : spot.x === 0
          ? { dx: -1, dy: 0 }
          : spot.x + spot.w === size
            ? { dx: 1, dy: 0 }
            : spot.y + spot.d === size
              ? { dx: 0, dy: 1 }
              : null;
    const front = out
      ? () => {
          const v = viewDir(out.dx, out.dy);
          return v.dx > 0 || v.dy > 0;
        }
      : spot.sprite === 'land/tc-arch' ? () => viewTurn() === 3 : null; // 이 방향에서는 돌문이 지도 탁자를 가린다.
    let art = { name: spot.sprite, left: 0, top: 0, flip: false };
    const roof = spot.sprite.startsWith('city/dt-vault') && isHillMap(this.mapId) ? hillMap(this.mapId).glassRoof : undefined;
    // 강변 정자의 바닥은 사람보다 늘 뒤라 옅어지지 않는다(지붕은 riverSide.ts가 옅게 한다).
    const under = spot.sprite === 'city/rg-gazebo-base' ? () => false : roof && (() => this.me.tile.x >= roof[0] && this.me.tile.y >= roof[1] && this.me.tile.x <= roof[2] && this.me.tile.y <= roof[3]);
    const lift = this.world.groundLift(spot.x, spot.y) + (spot.sprite === 'land/kc-chandelier' ? 94 : 0);
    const lay = () => {
      // 지운 시작마을 소품(2026-12-13, townDecor.ts)은 띠를 모두 거둔다(아래 removed 길).
      const specs = gone?.() ? [] : propStrips(spot, propArt(spot.sprite as SpriteName, spot.w, spot.d));
      if (lift) for (const spec of specs) spec.y -= lift;
      // 정자 마루는 네 귀퉁이 가운데 가장 뒤 칸의 깊이로 깔아 위에 선 사람이 앞에 보인다.
      if (spot.sprite === 'city/rg-gazebo-base') {
        const [r, d] = [spot.x + spot.w - 1, spot.y + spot.d - 1];
        const back = Math.min(depthOf(spot.x, spot.y), depthOf(r, spot.y), depthOf(spot.x, d), depthOf(r, d)) - 1;
        for (const spec of specs) spec.depth = back;
      }
      // 지금 방향 그림과 그 왼쪽 위 월드 자리(시작마을 이름표·굴뚝·문 자리, showVillageBuilding)
      const first = specs[0];
      if (first) {
        const visible = first.flip ? sprite(first.name).width - first.sx - first.width : first.sx;
        art = { name: first.name, left: first.x - visible, top: first.y, flip: first.flip };
      }
      specs.forEach((spec, i) => {
        this.spriteTexture(spec.name);
        const texture = this.textures.get(spec.name);
        if (!texture.has(spec.frame)) texture.add(spec.frame, 0, spec.sx, 0, spec.width, spec.height);
        let image = strips[i];
        if (!image) {
          image = this.add.image(spec.x, spec.y, spec.name, spec.frame).setOrigin(0, 0);
          if (spot.w * spot.d > SMALL_PROP) image.setData('large', true);
          strips.push(image);
          this.mapImages.push(image);
          // 시작마을의 나무 문은 제 안에 고리가 있으니 고리를 덮어도 흐리게 하지 않는다.
          if (!under && !(this.mapId === DEFAULT_MAP && spot.open)) this.viewCovers.push(image);
          // 도는 애니메이션: 띠마다 따로 옮기면 소품이 찢어지므로 모든 띠를 소품 가운데 땅 점으로 같이 옮긴다.
          const strip = image;
          this.turnRigs.set(strip, () => ({ kind: 'stand', obj: strip, at: gridToWorld(spot.x + spot.w / 2, spot.y + spot.d / 2) }));
          if (front) this.frontEdgeProps.set(strip, front);
        } else if (image.texture.key !== spec.name || image.frame.name !== spec.frame) image.setTexture(spec.name, spec.frame);
        image.setPosition(spec.x, spec.y).setDepth(spec.depth).setFlipX(spec.flip);
        if (spot.sprite.startsWith('city/ar-r-lowshelf') && isLandmarkRoom(this.mapId)) {
          image.setTint(spec.name.endsWith('-back') ? 0x9ab0d3 : 0xc8d4ed);
        }
        if (this.world.map.hill) {
          this.blockChunks.add(image, spot.x, spot.y);
          this.shadeStanding(image, spec.name, spot.x, spot.y, spot.w, spot.d);
        }
      });
      const removed = strips.splice(specs.length);
      group.splice(0, group.length, ...strips, ...extras);
      for (const extra of removed) {
        this.turnRigs.delete(extra);
        this.frontEdgeProps.delete(extra);
        this.covers.remove(extra);
        this.blockChunks.remove(extra, spot.x, spot.y);
        this.mapImages = this.mapImages.filter((image) => image !== extra);
        this.viewCovers = this.viewCovers.filter((image) => image !== extra);
        extra.destroy();
      }
      const k = big?.() ?? 1;
      if (k === 1) return;
      const c = gridToWorld(spot.x + spot.w / 2, spot.y + spot.d / 2);
      for (const image of strips) image.setScale(k).setPosition(c.x + (image.x - c.x) * k, c.y - lift + (image.y - c.y + lift) * k);
    };
    lay();
    this.covers.add(group, under);
    this.viewRelayout.push(lay);
    return { left: art.left, top: art.top, doorPieces: [] as Phaser.GameObjects.Image[], art: () => art, strips: strips as readonly Phaser.GameObjects.Image[], relay: lay };
  }

  /**
   * 마을 건물 문 그림에서 건물 띠 [sx, sx + width) 안에 드는 조각 하나(그 띠와 겹치지 않으면 null). 조각마다 여닫힘 네 장을
   * '문:장:조각 시작' 프레임으로 처음 한 번 단다(그림 doors/village-doors, 건물마다 한 줄).
   */
  private addDoorPiece(door: VillageDoor, left: number, top: number, sx: number, width: number, depth: number) {
    if (!door.art || !door.frame || door.row === undefined) return null;
    const from = Math.max(sx, door.art.x);
    const to = Math.min(sx + width, door.art.x + door.frame.w);
    if (to <= from) return null;
    const texture = this.textures.get(this.spriteTexture('doors/village-doors'));
    const cut = from - door.art.x;
    for (let f = 0; f < 4; f++) {
      const key = `${door.to}:${f}:${cut}`;
      if (!texture.has(key)) texture.add(key, 0, f * door.frame.w + cut, door.row, to - from, door.frame.h);
    }
    return this.add
      .image(left + from, top + door.art.y, 'doors/village-doors', `${door.to}:0:${cut}`)
      .setOrigin(0, 0)
      .setDepth(depth)
      .setData('cut', cut);
  }

  /**
   * 건물 안 나가는 문(2026-11-28, tower.ts EXIT_DOORS): 앞쪽 변 발판 앞에 선 두 짝 문 한 장. 그림은 건물 안에 있을 때만 GPU에 둔다(clearMap이 지움).
   */
  private showExitDoor(id: TowerId, corner: { x: number; y: number }) {
    const art = EXIT_DOORS[id];
    const portals = this.world.portals.filter((p) => p.door && (p.front || p.to === 'plains'));
    if (!art || !portals.length) return;
    const sheet = CITY_ROOMS[id]?.out?.sheet;
    const name = this.spriteTexture(sheet ?? 'doors/exit-doors');
    const texture = this.textures.get(name);
    const { w, h } = sheet ? { w: texture.source[0].width / 4, h: texture.source[0].height } : EXIT_DOOR_FRAME;
    const dx = (EXIT_DOOR_FRAME.w - w) / 2;
    const dy = EXIT_DOOR_FRAME.h - h - dx / 2;
    for (let f = 0; f < 4; f++) if (!texture.has(`${id}:${f}`)) texture.add(`${id}:${f}`, 0, f * w, sheet ? 0 : art.row, w, h);
    const back = portals[portals.length - 1];
    const image = this.add
      .image(corner.x + art.u + dx, corner.y + art.v + dy, name, `${id}:0`)
      .setOrigin(0, 0)
      .setDepth(depthOf(back.x, back.y) + 2);
    this.mapImages.push(image);
    this.walkDoors.push(new WalkDoor([image], portals, (f) => `${id}:${f}`, { w, h }));
    if (TURN_FLOORS.has(id)) this.anchorExitDoor(id, image, portals);
    this.covers.add([image]);
  }

  /**
   * 돌릴 수 있는 층의 나가는 문 그림(2026-12-06 Q/E 1.5단계): 문 세 칸이 걸친 변의 가운데 점(바닥 경계선)에 회전 0과 같은 차이로 붙인다.
   * 그 변이 화면에서 회전 0과 같은 기울기면 그대로, 다른 기울기면 좌우를 뒤집어 붙인다. 앞 변이든 뒤 벽이든 늘 그린다(제가 정한 것).
   * 깊이는 앞 변이면 문 세 칸 가운데 가장 앞 칸의 depthOf + 2(회전 0이면 예전과 같음), 뒤 벽이면 4층 발코니 문처럼 벽 그림 바로 앞
   * (DEPTH_FLOOR_TILE − 0.01)이라 문 칸에 선 사람과 소품이 문보다 앞에 그려진다.
   */
  private anchorExitDoor(id: TowerId, image: Phaser.GameObjects.Image, portals: Portal[]) {
    const [x0, y0] = FLOORS[id].area;
    const first = portals[0];
    const normal = { dx: Math.sign(first.x - (first.landing?.x ?? first.x)), dy: Math.sign(first.y - (first.landing?.y ?? first.y)) };
    const along = portals.map((p) => (normal.dx ? p.y : p.x));
    const middle = (Math.min(...along) + Math.max(...along) + 1) / 2;
    const mid = normal.dx ? { x: first.x, y: middle } : { x: middle, y: first.y };
    // 회전 0 투영에서 잰 문 그림 왼쪽 위와 가운데 점의 차이
    const corner0 = projectView(x0, y0);
    const mid0 = projectView(mid.x, mid.y);
    const corner = gridToWorld(x0, y0);
    const ox = image.x - corner.x + corner0.x - mid0.x;
    const oy = image.y - corner.y + corner0.y - mid0.y;
    const place = () => {
      const at = gridToWorld(mid.x, mid.y);
      const turned = viewDir(normal.dx, normal.dy);
      const same = (turned.dx !== 0) === (normal.dx !== 0);
      image.setFlipX(!same).setPosition(same ? at.x + ox : at.x - ox - image.width, at.y + oy);
      const back = turned.dx < 0 || turned.dy < 0;
      image.setDepth(back ? DEPTH_FLOOR_TILE - 0.01 : Math.max(...portals.map((p) => depthOf(p.x, p.y))) + 2);
    };
    if (viewTurn()) place();
    this.viewRelayout.push(place);
    // 도는 애니메이션: 앞 변에 선 문은 문 가운데 땅 점으로 옮긴다(뒤 벽에 붙었으면 벽과 같이 비틂, collectTurn).
    this.turnRigs.set(image, () => (image.depth >= 100 ? { kind: 'stand', obj: image, at: gridToWorld(mid.x, mid.y) } : null));
  }

  /** 노동청과 대장간 굴뚝에서 연기가 피어오른다. */
  private showChimneySmoke(left: number, top: number, at: { x: number; y: number }) {
    const smoke = this.add
      .image(left + at.x, top + at.y, SMOKE_FRAMES[0])
      .setOrigin(0.5, 1)
      .setDepth(depthOf(this.world.map.size, this.world.map.size));
    this.chimneySmoke.push(smoke);
    this.mapImages.push(smoke);
    return smoke;
  }

  /** 맵 하나를 화면에 올린다. 블록과 다른 플레이어는 서버에서 받아 채운다. */
  private showMap(id: MapId) {
    this.mapId = id;
    // 시간대와 바탕색을 정하기 전에 앞 층의 것을 치운다(옥상 바깥 색이 남지 않게).
    this.store?.leave();
    // 맵마다 곡을 바꾸고(같은 곡이면 그대로 이어 틂, 보스 마당은 1초 겹침).
    window.clearTimeout(this.bossBgmTimer);
    this.syncBgm(isBossYard(id) ? 1 : BGM_FADE);
    // 들어오며 이미 있던 사람들이 한꺼번에 '나타남' 포탈 소리를 내지 않게 잠깐 막는다(에이전트가 정함, 2초).
    this.quietArrivalsUntil = performance.now() + 2000;
    const info = MAPS[id];
    // 4층 숨은 방은 2026-11-27부터 따로 된 방(맵)이다. 들어오면 방 이름 글을 띄운다(예전 4층 안에서 드러날 때와 같음).
    if (id === 'hideout') this.hud.announce(HIDEOUT.title);
    // 시작마을: 서버에서 받은 지운 장식을 이번 그리기에 적용한다(townDecor.ts, 맵 자료·그림이 모두 이것을 본다).
    if (id === DEFAULT_MAP) {
      beginDecorBuild();
      // 지운 바닥도 같다(2026-12-13 PM 덧붙임). 이미 구운 바닥 그림이 되살린 칸을 맨땅으로 칠했으면 그 그림은 버리고 다시 굽는다.
      beginFloorBuild();
      this.checkFieldBare();
    }
    this.world = new World(generateMap(id), this.visiblePortals(id));
    // 바닥 타일 블록은 '#' 칸·남은 장식 칸이 아니면 금지 칸에도 놓는다(2026-12-13 PM 덧붙임, 서버 plains_cell_open과 같음).
    if (id === DEFAULT_MAP) this.world.floorOpen = townCellOpen;
    // 화면 회전: 맵에 들어가며 그 맵의 회전을 먼저 정한다(돌리지 않는 맵은 늘 0). 아래 그리기가 모두 이것을 따른다.
    setView(canTurn(id) ? savedTurn(id) : 0, this.world.map.size);
    this.onTurnable?.(canTurn(id));
    this.turnPending = null;
    Avatar.onHills = this.world.map.hill !== null;
    this.villaDoorImage = null;
    this.interiorFloor = null;
    this.blockedWalls = blockedWallCells(id);
    // 7, 8층처럼 넓은 맵은 월드 범위가 왼쪽 아래로 더 나가서 바닥 그림과 카메라 범위를 맵마다 맞춘다.
    const rect = worldRect(this.world.map.size);
    const groundKey = this.groundTexture(id);
    // 첫 바닥은 여러 프레임에 나눠 준비한다. 그동안 마을 물건만 먼저 보이지 않게 한다.
    this.game.canvas.parentElement?.classList.toggle('waiting-field', id === DEFAULT_MAP && groundKey === '__DEFAULT');
    const groundAt = this.groundOffsets.get(groundKey);
    this.ground.setTexture(groundKey).setPosition(groundAt ? groundAt.x : rect.left, groundAt ? groundAt.y : 0).setScale(groundAt?.scale ?? 1);
    this.hills.enter(id, this.world.map.hill);
    this.enterOutland(id);
    // 발코니만 따라가는 자리가 다르다(updateBalconyCamera). 그 밖의 맵은 캐릭터를 화면 가운데에 둔다.
    this.cameras.main.setFollowOffset(0, 0);
    this.balconyCam = false;
    this.setMapBounds(rect.left - CAMERA_PAD_X, -CAMERA_PAD_Y, rect.width + CAMERA_PAD_X * 2, rect.height + CAMERA_PAD_Y * 2);
    if (id === 'farm') this.setMapBounds(rect.left - FARM_VIEW_PAD.x, -FARM_VIEW_PAD.y, rect.width + FARM_VIEW_PAD.x * 2, rect.height + FARM_VIEW_PAD.y * 2);
    // 모험 맵은 걷는 땅 윤곽을 한 번 굽고, 지역 맵(입구 맵 말고)이면 지역 전체지도 버튼을 보인다(2026-11-25).
    const adventureMap = isAdventure(id);
    const outline = adventureMap ? { cells: this.world.map.terrain, size: this.world.map.size, ground: Terrain.Ground } : undefined;
    this.minimap.setMap(info.name, info.color, this.world.map.bounds, adventureMap, outline, adventureMap && advMap(id)?.zone ? '전체지도' : worldMapHere(id));
    if (isHillMap(id)) this.addVisits([id]);
    this.minimap.setRelief(this.world.map.hill, isHillMap(id) ? (hillMap(id).miniRoads ?? hillMap(id).roads ?? null) : null);
    this.showMapWays(id);
    this.minimap.setHelp(mapHelp(id));
    // 언덕 맵이면 [귀환하기](맵 이름을 적지 않고 hillMaps.ts에 있는 맵 모두)
    this.hillReturn ??= new HillReturn(document.getElementById('hud')!, () => this.askHillReturn(), () => this.road?.toggleRoad());
    document.getElementById('hud')?.classList.toggle('q-run', isRunMap(id));
    this.hillReturn.show(isHillMap(id), isRunMap(id));
    this.souvenirs.enter(isHillMap(id) ? id : null);
    this.fishing.enter(id);
    this.mine.enter(id);
    this.chapterSeen = '';
    this.minimapEpoch++;
    const fog = this.outland.fog(id, SNOW_MAPS.has(id));
    this.cameras.main.setBackgroundColor(
      fog !== null
        ? fog
        : info.mood
        ? info.mood.background
        : info.background
          ? info.background
          : info.dark
          ? DARK_BACKGROUND
          : isTower(id)
            ? INDOOR_BACKGROUND
            : WORLD_BACKGROUND,
    );
    // 모험 지역 맵이면 그 지역 배경 그림을 단색 위에 깐다(같은 지역이면 그대로, 입구 맵·마을이면 내려놓음).
    // 그림은 지역 id 번호(adv_2 = 지옥)로 고른다. 맵 자료 zone은 자리 번호라 2026-12-03부터 지옥·유령 늪에서 다르다.
    this.advBackdrop.show(isAdventure(id) && advMap(id)?.zone ? backdropRegion(id) : undefined);
    // 맵 바깥 풍경 그림(낚시터 등, mapBackdrop.ts): 맵과 함께 움직이게 월드에 고정하고 카메라가 갈 수 있는 범위를 덮는다. 없는 맵이면 내려놓는다.
    // 시작마을은 시간대마다 다른 그림이다(2026-12-06, mapBackdrop.ts phases).
    this.workBackdrop.show(id, { x: rect.left - CAMERA_PAD_X, y: -CAMERA_PAD_Y, width: rect.width + CAMERA_PAD_X * 2, height: rect.height + CAMERA_PAD_Y * 2 }, this.dayPhase);
    // 배경 그림은 회전 0에서 본 한 장이라 돌린 화면에서는 숨긴다(작업장 Q/E 2부, 제가 정한 것). 낚시터 배경 B 바닥을 깔았으면 보인다.
    // 시작마을 배경은 마름모 둘레가 고르게 그려져 어느 방향에서나 보인다(3단계).
    this.workBackdrop.setShown(viewTurn() === 0 || this.workBackdrop.turnFree(id) || groundKey === backdropTurnKey(id, viewTurn()));
    // 바깥 맵은 KST 시간대 색을 덮고, 전쟁터는 늘 어둡고 손전등 빛만 보인다(2026-11-13 사용자 요청).
    // 모험 맵은 시간대 색을 덮지 않는다(2026-11-22 사용자 "모험에서 전체적으로 너무 안보인다", 밤 덮개 "없앰 (추천)"). 지옥 분위기 색(mood)은 그대로 덮는다.
    this.flashlight.setActive(info.dark === true, this.world.map.size);
    this.syncSnow();
    this.roomDark = false;
    this.roomSwitch = null;
    const sunless = isHillMap(id) && hillMap(id).sunless === true;
    this.daylight.setMap(
      !isTower(id) && !info.dark && !isAdventure(id),
      rect.left - DAYLIGHT_PAD,
      -DAYLIGHT_PAD,
      rect.width + DAYLIGHT_PAD * 2,
      rect.height + DAYLIGHT_PAD * 2,
      info.mood ?? (sunless ? { color: 0, alpha: 0 } : null),
      id === DEFAULT_MAP,
      isField(id),
    );
    if (sunless) this.daylight.force('evening', false);
    if (isTower(id)) this.showInterior(id);
    if (id === 'mine') this.startMineMobs();
    if (isDungeon(id)) this.startMonsters(id);
    else if (info.work) void this.startWorkMonster(id as WorkId);
    if (id === 'farm') this.startFarm();
    if (isAdventure(id)) void this.startAdventureField(id);
    // 모험 맵에서는 이름표 아래 필드 HP 막대를 빼고(CSS), 정보 칸·내 이름표를 판 레벨로 바꾼다. 마을로 돌아오면 마을 것.
    document.getElementById('hud')?.classList.toggle('in-adventure', isAdventure(id));
    // 마을 인벤토리는 모험에서 열지 않는다(I는 스텟 판, 휴대폰 [인벤토리] 버튼은 숨김): 열어 둔 채 들어오면 닫는다.
    if (isAdventure(id)) this.hud.close();
    this.refreshRunLevel();
    // 모험 지옥은 가장자리 어둠을 약하게(2026-11-22 밝기, 옛 지옥 던전은 그대로).
    if (info.mood) this.gloom.show(this.world.map.walls.filter((wall) => wall.id === 'lava'), isAdventure(id));
    else this.gloom.clear();
    this.chimneySmoke = [];
    this.steams = [];
    this.glints = [];
    this.rideLamps = { map: '', all: [] };
    this.fair?.leave();
    this.fairFun?.leave();
    this.downtown?.leave();
    this.riverside?.leave();
    this.sprays = [];
    const tintFrom = this.mapImages.length;
    // 크리스마스 트리(2026-12-04): 장식을 구운 캔버스 텍스처를 트리 그림 이름으로 먼저 둔다(건물 띠가 그 텍스처를 씀).
    const xmasVillage = XMAS && id === DEFAULT_MAP;
    this.covers.spread = WIDE_MAPS.has(id);
    this.xmasGlows = [];
    this.caps.clear();
    this.runProps.clear();
    this.runTrees.clear();
    this.xmasTreeAt = null;
    if (xmasVillage) {
      this.xmasTree ??= new XmasTreeView(this, this.session.profile.id);
      this.xmasTree.ensureTexture();
    }
    for (const building of this.world.map.buildings) {
      // 칸만 막는 빈 그림은 세우지 않는다(번화가에만 이백 개쯤이라 들어갈 때의 긴 프레임이 줄어든다).
      if (building.sprite === 'city/fr-blank') continue;
      // 시작마을(2026-12-06 화면 회전 3단계): 새 건물 그림 네 방향과 방향마다 다시 놓는 이름표·굴뚝·문 표시
      if (id === DEFAULT_MAP) {
        this.showVillageBuilding(building, xmasVillage);
        continue;
      }
      // 언덕 방식 맵의 문 달린 건물(2026-12-24 건물 틀): 시작마을 건물과 같은 길로 그린다. 소품(props)은 아래 길 그대로다.
      const spec = isHillMap(id) ? buildingSpec(id, building) : undefined;
      if (spec) {
        this.showVillageBuilding(building, false, spec);
        continue;
      }
      // 시작마을 건물 여덟 곳의 출입문(걸어서 지나가는 문, 2026-11-28)
      const door = id === DEFAULT_MAP ? VILLAGE_DOORS.find((v) => v.building.sprite === building.sprite && v.building.x === building.x && v.building.y === building.y) : undefined;
      if (isRunMap(id)) {
        this.showRunProp(building);
        continue;
      }
      if (building.sprite === 'land/st-orrery-base' && isLandmarkRoom(id)) {
        this.showOrrery(building);
        continue;
      }
      const shown = this.showBuilding(building, door);
      const { left, top, doorPieces } = shown;
      if ((isLandmarkRoom(id) || (SCHOOL_ART.has(building.sprite) && id.startsWith('school'))) && 'strips' in shown) {
        for (let i = 0; i < building.w; i++) for (let j = 0; j < building.d; j++)
          this.eventArt.set((building.x+i) + ',' + (building.y+j), shown.strips);
      }
      if (door && doorPieces.length) {
        const portals = this.world.portals.filter((p) => p.door && p.to === door.to);
        this.walkDoors.push(new WalkDoor(doorPieces, portals, (f, i) => `${door.to}:${f}:${doorPieces[i].getData('cut')}`, door.frame));
      }
      const chimney = id === DEFAULT_MAP ? CHIMNEYS[building.sprite] : undefined;
      if (chimney) this.showChimneySmoke(left, top, chimney);
      if (building.sprite === CASTLE.sprite) this.addSign(CASTLE.name, left + CASTLE_SIGN.x, top + CASTLE_SIGN.y);
      if (building.sprite === SHOP.sprite) this.addSign(SHOP.name, left + SHOP_SIGN.x, top + SHOP_SIGN.y);
      if (building.sprite === EXCHANGE.sprite) this.addSign(EXCHANGE.name, left + EXCHANGE_SIGN.x, top + EXCHANGE_SIGN.y);
      // 모든 건물에 같은 노란 이름표를 단다(2026-11-15 사용자 "어떤 건물은 이름표가 있고 어디는 없다"). 지붕 위 가운데.
      const plain = PLAIN_SIGNS[building.sprite];
      if (plain && id === DEFAULT_MAP) {
        this.addSign(plain.name, left + plain.x, top + plain.y);
        if (plain.hang) this.tags.hang(`sign-${plain.name}`);
      }
    }
    // 시작마을 가운데 2×2칸 캠프파이어 불꽃과 이름표('캠프파이어'. 길 안내 '산길 ↖'은 2026-11-28 뺌)
    if (xmasVillage) void this.xmasTree?.load();
    // 크리스마스 동안은 모닥불 대신 트리라 불꽃·이름표를 두지 않는다(xmas.ts).
    if (id === DEFAULT_MAP && !XMAS) {
      this.showCampFlame(VILLAGE_FIRE.art, VILLAGE_FIRE.gx, VILLAGE_FIRE.gy, VILLAGE_FIRE.lift);
      const flame = this.campFlame;
      if (flame) {
        // 화면 회전(3단계): 불 땅 점에 다시 놓는다.
        const place = () => {
          const g = gridToWorld(VILLAGE_FIRE.gx, VILLAGE_FIRE.gy);
          flame.at = { x: g.x, y: g.y - VILLAGE_FIRE.lift };
          // 2026-12-12 B2 배치: 화덕 (27~28, 22~23)에서 지금 보기로 가장 앞 칸의 깊이(땅 점 둘레 2×2칸)
          flame.image.setPosition(flame.at.x, flame.at.y).setDepth(areaDepth(VILLAGE_FIRE.gx - 1, VILLAGE_FIRE.gy - 1, 2, 2) + 0.01);
        };
        place();
        this.viewRelayout.push(place);
        this.turnRigs.set(flame.image, () => ({ kind: 'stand', obj: flame.image, at: gridToWorld(VILLAGE_FIRE.gx, VILLAGE_FIRE.gy) }));
      }
      for (const sign of VILLAGE_CAMP_SIGNS) {
        const at = gridToWorld(sign.gx, sign.gy);
        this.addSign(sign.text, at.x, at.y - sign.lift);
        this.anchorGroundTag(`sign-${sign.text}`, sign.gx, sign.gy, sign.lift);
      }
    }
    if (id === 'farm') this.showFences();
    if (id === 'farm') this.farmSails = new FarmSails(this, DEPTH_GROUND - 0.5);
    if (id === DEFAULT_MAP) {
      this.showTownFurniture();
      this.showBorders();
    }
    // 옥상 소품(바닥 그림과 같이 시간대 색을 곱함, 디자인 floorTint)
    if (id === 'rooftop' || id === 'villa3') this.floorTinted.push(...this.mapImages.slice(tintFrom));
    this.tintFloor();
    // 등 빛: 시간대 덮개가 있는 바깥 맵만(건물 안, 전쟁터, 분위기 색 맵은 뺀다, lantern-glow.md 7-5)
    // 건물 안은 플레이어가 놓은 등만 늘 같은 진하기로 켠다(2026-11-27 room-rules.md 6절).
    // 언덕 맵의 한 칸짜리 등(glow.ts FIXED_LIGHTS의 ruin/*)은 나무 목록에 있어 함께 넘긴다.
    const { buildings } = this.world.map;
    this.glows.enter(!info.dark && !info.mood, this.world.map.hill ? [...buildings, ...this.world.map.trees, ...hillGlows(id), ...hallGlows(buildings)].map((b) => ({ ...b, sprite: hillLightName(b.sprite.replace(/^field\//, ''), isHillMap(id) && hillMap(id).pale), lift: this.world.groundLift(b.x, b.y), off: capOff(b.sprite as SpriteName) !== null || lampShut(b.sprite) })) : id === 'farm' ? [...buildings, ...farmGlows(), ...farmSiteGlows()] : [...buildings, ...waySprites(id)], isTower(id));
    if (id === 'annex') this.showRoomSwitch();
    // 캠프파이어 맵은 늘 밤이라 고정 빛을 늘 세기 1로 켠다(건물 안 꼴 맵이어도, 2026-11-28 camp-map.json fire.lights).
    if (id === 'campfire') {
      for (const light of CAMP_LIGHTS) {
        const handle = this.glows.addSteady(light.key, light.look, gridToWorld(light.gx, light.gy));
        if (light.fire) this.campFireLight = handle;
      }
    }
    // 대장간 화로 불빛(2026-12-25): 방은 밤에도 밝아 늘 켠 빛으로 둔다. 화면을 돌리면 화로 앞 칸을 따라간다.
    if (id === 'smithy') {
      const light = this.glows.addSteady('glow-smithy-forge', FORGE_GLOW, this.standPoint(FORGE_GLOW_AT.x, FORGE_GLOW_AT.y));
      this.viewRelayout.push(() => light.moveTo(this.standPoint(FORGE_GLOW_AT.x, FORGE_GLOW_AT.y)));
    }
    if (isAdventure(id)) this.showAdvLamps(id);
    this.showSpots(id);
    this.showWalls();
    // 크리스마스 장식(모험 맵·시작마을 빼고): 문 위 리스가 문 그림을 따라가서 걸어 지나가는 문을 만든 뒤에 놓는다.
    const decor = this.xmasDecor.show(id, this.world.map.size, this.walkDoors);
    for (const image of decor.floor) this.covers.add([image]);
    if (FLOOR_TINT[id]) {
      this.floorTinted.push(...decor.all);
      this.tintFloor();
    }
    this.xmasDecor.syncBlocks((x, y) => this.world.isOccupied(x, y));
    const boards: Phaser.GameObjects.Image[] = [];
    const turnFloor = turnMap(id);
    for (const { sprite, x, y, leaf } of this.world.map.trees) {
      // 빛버섯은 꺼진 채로 서고, 여정이 켠다(plainCaps.ts).
      const off = capOff(sprite);
      const tree = this.addSprite(off ?? sprite, x, y, leaf);
      if (isRunMap(id)) this.runTrees.set(`${x},${y}`, tree);
      if (off) this.caps.set(x * 1000 + y, { image: tree, on: this.spriteTexture(sprite), off: this.spriteTexture(off) });
      if (info.dark) tree.setTint(BURNT_TINT);
      else this.shadeStanding(tree, sprite, x, y);
      // 시작마을 벤치는 지울 수 있다(2026-12-13, townDecor.ts).
      const bench = id === DEFAULT_MAP && sprite === 'villa/bench-out' ? TOWN_DECOR.get(decorKey(x, y)) : undefined;
      if (bench) this.decorViews.set(bench.key, { images: () => [tree], hide: () => this.hideDecorImage(tree) });
      if (sprite === 'board') boards.push(tree.setScale(0.58));
      // 뒷모습이 있는 소품(2026-12-07 시작마을 후속: 게시판·명예의 전당 간판, 빌라 앞 벤치)은 방향마다 그림과 좌우를 다시 고른다(propArt).
      const benchTurn = bench ? benchTurnAt(x, y) : -1;
      if (turnFloor) this.anchorToCell(tree, x, y, hasSprite(`${sprite}-back`) ? () => this.faceTree(tree, sprite, benchTurn) : undefined);
      if (benchTurn >= 0 && !viewTurn()) this.faceTree(tree, sprite, benchTurn);
    }
    if (isHillMap(id)) {
      this.showHillPieces(hillMap(id));
      this.showTallGrass(hillMap(id));
      this.showSteams(hillMap(id));
      this.showGlints(hillMap(id));
      this.showMist(hillMap(id));
      this.showGusts(hillMap(id));
      this.showGale(hillMap(id));
      this.showStarSea(hillMap(id));
      this.showAbyssSea(hillMap(id));
      this.boneWind.enter(hillMap(id), (image) => this.mapImages.push(image));
      if (hillMap(id).fair) this.showFair(ridesOf(id));
      if (hillMap(id).downtown) this.showDowntown(id);
      if (id === 'cityriver') this.showRiverside(id);
      this.showFountains(hillMap(id));
    }
    if (isCityRoom(id)) {
      if (ridesOf(id).length) this.showFair(ridesOf(id), false);
      if (id === 'down_clock') this.showDowntown(id);
      if (StoreLife.owns(id)) this.showStore(id);
      if (id === 'river_mill') this.showRiverside(id);
    }
    if (id === 'kitchen' || id === 'campfire') {
      const steam = (this.cookSteam ??= new CookSteam(this));
      steam.enter(id);
      this.viewRelayout.push(() => steam.relayout());
    }
    if (FAIR_FUN[id]) this.showFairFun(id);
    this.showWaySigns(id);
    if (import.meta.env.DEV) this.showSpotMarks(spotsWanted());
    if (id === 'tower1') this.showCafeFurniture(CAFE_FURNITURE);
    // 단독주택 안 가구(2026-12-18, homes.ts): 카페 가구와 같은 길
    else if (homeFurniture(id).length) this.showCafeFurniture(homeFurniture(id));
    // 주방 안 가구(2026-12-24, kitchenRoom.ts): 같은 길
    else if (id === 'kitchen') this.showCafeFurniture(KITCHEN_FURNITURE);
    // 시작마을 가게 안 가구(2026-12-25, shopRooms.ts): 같은 길
    else if (isShopRoom(id)) this.showCafeFurniture(shopFurniture(id));
    // 빌라 로비와 2층 복도의 가구(2026-12-25, villaRooms.ts): 같은 길
    else if (villaFurniture(id).length) this.showCafeFurniture(villaFurniture(id));
    else if (roomFurniture(id).length) this.showCafeFurniture(roomFurniture(id));
    else if (dressFurniture(id).length) this.showCafeFurniture(dressFurniture(id));
    this.transit.enter(id);
    this.cables.enter(id);
    this.sights.enter(id);
    this.barnGap.enter(id);
    if (id === 'plains') this.viewRelayout.push(() => this.barnGap.relayout());
    if (isLandmarkRoom(id)) void this.enterEvents(id);
    this.plays.enter(id);
    void this.showSchool(id);
    if (id === 'cityriver') this.riverPlay.enter(this.session.profile.id);
    if (VIEW3D_ON) {
      const add = (x: number, y: number, w: number, h: number, upright: boolean) => {
        this.plays.add({
          id: id === 'school_music' ? 'school-piano' : 'piano',
          name: '',
          kind: 'piano',
          arg: upright ? 1 : 0,
          stand: [x, y + h],
          cells: Array.from({ length: w * h }, (_, i) => [x + (i % w), y + Math.floor(i / w)] as const),
        });
      };
      for (const p of [...roomProps(id), ...dressProps(id)]) {
        if (/^city\/(sc-r-stagepiano|dr-piano)/.test(p.sprite) || (id === 'down_depart' && p.sprite.startsWith('city/sc-r-piano'))) add(p.x, p.y, p.w, p.d, false);
      }
      for (const p of [...roomFurniture(id), ...homeFurniture(id), ...villaFurniture(id)]) {
        if (String(p.id).startsWith('rd_piano_upright')) {
          const { x0, y0, a, b } = footprintOf(p.id, p.x, p.y);
          add(x0, y0, a, b, true);
        }
      }
    }
    // 모험 맵에서 새로고침한 화면도 돌아올 때 야영지의 포탈 앞에 서게 어느 맵에서든 묻는다(답은 한 번만 받아 둔다).
    void tripOn().then((on) => on && setCampStands());
    this.campComing = id === 'plains' ? this.raiseTripGate() : null;
    if (isPlainMap(id)) void this.readyPlain().then((plain) => plain.enter(), () => undefined);
    if (isRunMap(id)) void this.readyRoad().then((road) => road.enter(), () => undefined);
    // 캠프파이어 맵: 소품·나무에도 밤 색을 곱한다(바닥은 showCampMap에서 넣음, 불꽃·빛·하늘은 그대로).
    if (id === 'campfire') {
      this.floorTinted.push(...this.mapImages.slice(tintFrom).filter((image) => image !== this.campFlame?.image && image !== this.campEmbers?.image));
      this.tintFloor();
    }
    // 사람에게도 밤 색(캠프파이어 맵만, 다른 맵으로 가면 푼다). 처음 접속할 때는 캐릭터를 맵을 그린 뒤 만들어 거기서 입힌다.
    this.me?.setNight(id === 'campfire' ? CAMP_NIGHT_TINT : null);
    for (const { tile, x, y } of this.world.map.props) this.addTileProp(tile, x, y);
    this.showPieces(this.world.map);
    for (const { kind, x, y } of this.world.map.battleProps) {
      const image = this.addMapArt(`battle-${kind}`, BATTLE_ART[kind], x, y);
      if (kind === 'crater') image.setDepth(DEPTH_DECAL);
    }

    // 걸어서 지나가는 문(Portal.door)과 그림 없는 칸(Portal.secret)은 포탈 그림·이름표가 없다. 길 끝은 가운데 칸 하나에 빛기둥이 선다(Portal.light).
    this.portalSprites = this.world.portals.filter(showsPortal).map((portal) => this.addPortalSprite(portal));
    // 건물 안에서 나가는 문은 문 앞 칸에 같은 고리와 이름이 선다. 밖으로 나가는 문도 포탈도 없는 방(교실, 빌라 방)은 그 방의 문이 나가는 문이다.
    this.exitDoor = this.walkDoors.find((door) => door.portals[0]?.front) ?? (isTower(id) && !this.portalSprites.length ? this.walkDoors[0] : undefined);
    if (!isLandmarkRoom(id) && this.walkDoors.some((door) => isLandmarkRoom(door.portals[0]?.to))) {
      void import('./landmarkEvents').then(({ locations }) => (this.landmarkSites = locations));
    }
    this.pressMarks ??= new PressMarks(this, () => this.presses(), () => {
      if (this.me.moving) return null;
      const { zoom } = this.cameras.main;
      const { w, h } = this.tags.size(this.session.profile.id);
      const bottom = this.me.sprite.y - HEAD_HEIGHT;
      return { x: this.me.sprite.x, bottom: this.me.sprite.y, top: bottom - h / zoom, half: w / 2 / zoom };
    });
    if (this.exitDoor?.portals[0]) {
      const [middle] = this.exitDoor.portals;
      const sprite: PortalSprite = { ...this.addPortalSprite({ ...middle, ...middle.landing }), exit: this.exitDoor };
      this.tags.ignoreRange(sprite.tag);
      this.portalSprites.push(sprite);
    }
    // 시작마을 축사의 문 앞에도 농장, 과수원과 같은 고리를 놓는다(2026-12-30). 이름은 건물 위에 있다.
    const barn = id === DEFAULT_MAP ? this.walkDoors.find((door) => door.portals[0]?.to === 'ranch') : undefined;
    if (barn) {
      const [door] = barn.portals;
      this.portalSprites.push({ ...this.addPortalSprite({ ...door, ...door.landing, quiet: true }), exit: barn });
    }
    if (turnFloor) {
      this.viewRelayout.push(() => {
        for (const { portal, image } of this.portalSprites) {
          const c = this.standPoint(portal.x, portal.y);
          image.setPosition(c.x, c.y).setDepth(depthOf(portal.x, portal.y));
        }
      });
    }
    // 건물 안·농장 NPC(2026-11-28)
    if (Ranch.includes(id)) {
      const ranch = new Ranch(this, this.world, this.tags, this.blockChunks, this.session, this.economy, (line) => this.hud.toast(line),
        async () => {
          let finished = false;
          let shown = false;
          await this.firstDay('rancher', (scene) => { finished = true; shown = scene; });
          return { finished, shown };
        },
        () => {
          const npc = this.npcs.all.find((n) => n.spec.id === 'rancher');
          if (npc) this.openJobTalk(npc);
        },
        () => ({ x: this.me.sprite.x, y: this.me.sprite.y - 14 }));
      this.ranch = ranch;
      this.viewRelayout.push(() => ranch.relayout());
    }
    if (Orchard.includes(id)) {
      this.orchard = new Orchard(this, this.world, this.tags, this.session, this.economy, line => this.hud.toast(line),
        async () => {
          let finished = false;
          let shown = false;
          await this.firstDay('orchardist', (scene) => { finished = true; shown = scene; });
          return { finished, shown };
        }, async (seen) => {
          const root = document.getElementById('hud');
          if (!root) return;
          this.keys.releaseDirections();
          this.clearRoute();
          await nightScene(root, seen, (on) => this.cameras.main.setVisible(!on));
        }, (x, y) => {
          const cam = this.cameras.main;
          return { x: (x - cam.worldView.x) * cam.zoom, y: (y - cam.worldView.y) * cam.zoom };
        }, {
          walk: (to) => this.walkTo(to),
          walking: () => this.route.length > 0 || this.me.moving,
          grip: (wx, wy) => this.me.aim(Math.atan2(wy - this.me.sprite.y, wx - this.me.sprite.x), 900),
        });
    }
    this.npcs.show(id);
    // 시작마을 부재 중 친구와 우편함(2026-12-04)
    this.away.show(id);
    // 신규 주민(시작마을과 주민이 가는 맵)과 시작마을 행인(2026-12-11)
    void loadResidentNames();
    this.residents.show(id);
    this.lightPeople();
    // 블록은 이 뒤에 서버에서 받아 놓는다(spawnBlock이 덮는지 본다). 마을 건물 문·나가는 문·NPC도 덮으면 안 된다(2026-11-28).
    const entrances = this.walkDoors.filter((door) => door.portals.some((p) => id === DEFAULT_MAP || p.to === DEFAULT_MAP || p.front || isHillMap(id))).flatMap((door) => door.images);
    // 길 끝 빛기둥은 지키지 않는다: 돌린 화면에서 그 앞에 선 건물이 통째로 비쳐 보이고, 이름표는 건물 위에도 보인다(2026-12-27 에이전트가 정함).
    this.keepClear.guard(
      [...this.portalSprites.flatMap(({ portal, image, exit }) => (portal.light || (exit && exit === barn) ? [] : [image])), ...boards, ...entrances, ...this.mailboxStrips, ...this.npcs.all.map(({ image }) => image)],
      this.portalFrameSets(),
    );
    this.clearAdventurePortals();
    if (turnFloor) this.enterTurnMap(id);
    // 크리스마스 작업장: 소품·나무·자원 그림 위쪽 가장자리에 눈을 얹은 사본으로 바꿔 낀다(그림마다 한 번, 그리는 수는 그대로).
    if (SNOW_MAPS.has(id)) this.capSnow(id !== DEFAULT_MAP && id !== 'fishing');
    this.packMap(true);
    void this.layExtras(id);
  }

  /** 소품의 종류가 아주 많은 놀이공원은 고정된 그림을 텍스처 한 장에 모아 그린다(mapSheet.ts). */
  private packMap(now = false) {
    if (this.mapId === 'fairgate') this.mapSheet.pack(this.blockChunks.images(), new Set(this.walkDoors.flatMap((door) => door.images)), now);
  }

  /**
   * 모험 맵 꾸밈(벽 블록, 나무, Infernus 조각)이 포탈 그림의 보이는 픽셀을 덮으면 반투명하게 둔다. 플레이어가 놓은 블록과 같은 규칙(keepClear,
   * 2026-11-16 사용자 "가려지면 안 된다")을 맵 꾸밈에도 쓴다(2026-11-18 맵 3판 앞 지역 포탈이 앞 줄 산울타리에 조금 가려서, 에이전트가 정함).
   * 디자인 세션이 자료를 고친 뒤(adventure-maps13.md 9절)에는 열세 장 모두 덮는 꾸밈이 0이라 아무것도 바꾸지 않는다. 맵 자료가 다시 바뀔 때를 위한 안전장치로 남긴다(에이전트가 정함).
   * 맵에 들어올 때와 포탈이 새로 보일 때 한 번만 본다(매 프레임 비용 없음). 반투명으로 둔 것은 내 캐릭터 가리기(CoverFader)에서 뺀다.
   */
  private clearAdventurePortals() {
    if (!isAdventure(this.mapId)) return;
    for (const image of this.mapImages) {
      if (image.alpha === KEEP_CLEAR_ALPHA || !this.keepClear.covers(image)) continue;
      this.covers.remove(image);
      image.setAlpha(KEEP_CLEAR_ALPHA);
    }
  }

  private addPortalSprite(portal: Portal): PortalSprite {
    const c = this.standPoint(portal.x, portal.y);
    const image = this.add
      .image(c.x, c.y, this.portalTexture(portal, 0))
      .setOrigin(0.5, PORTAL_ORIGIN_Y)
      .setDepth(depthOf(portal.x, portal.y))
      .setVisible(!this.uiHidden);
    const tag = `portal-${portal.to}-${portal.x}-${portal.y}`;
    // 길 끝 표지가 있는 포탈은 그 이름표가 대신한다(waySigns.ts).
    const signed = !portal.old && wayEnds(this.mapId).some((end) => end.to === portal.to);
    this.tags.add(tag, portal.adventure === 'zone' || portal.quiet || signed ? '' : `→ ${portalName(portal)}`, 'portal');
    if (signed) this.tags.setHidden(tag, true);
    if (portal.adventure === 'zone') this.paintZonePortal(tag, portal);
    return { portal, image, tag };
  }

  /**
   * 모험 맵에서 지금 보일 포탈(2026-11-18 사용자 "맵은 전체가 다 이어져있는 것이기 떄문에 시작맵에 포탈이 열리는 형식은 맞지않다", "판마다 다시 잡기", 앞 지역 포탈 "둔다 (추천)"): 다음 지역 포탈만 이번 판에 이 지역 보스를 잡았을 때(서버 runBosses에 지역 id) 보인다.
   * 새 판이면 다시 숨는다. 처음 잡은 기록(계정)은 보지 않는다. 별 하늘은 보스방이 둘이고 둘 다 같은 지역 보스다.
   * 입구 맵 포탈(평원 1), 같은 지역 앞뒤 맵, 앞 지역 포탈은 늘 열려 있다. 서버 adventure_move도 같은 규칙이다.
   */
  private visiblePortals(id: MapId): Portal[] {
    const all = portalsOf(id);
    if (!isAdventure(id)) return all;
    const view = this.adventure.view;
    if (!view) return [];
    const zone = this.adventure.zoneOfMap(id)?.id;
    const bossDown = zone !== undefined && view.runBosses.includes(zone);
    // 높은 지역 포탈(평원 1)은 이번 판에 그 맵 수문장을 이겼을 때 그 칸에 선다(2026-11-19 사용자 수문장)
    const gateOpen = view.runBosses.includes(`gate:${id}`);
    return all.filter((p) => (p.adventure !== 'next' || bossDown) && (p.adventure !== 'jump' || gateOpen));
  }

  /** 서버 값이 바뀌면(이번 판에 지역 보스를 잡음, 새 판) 모험 맵 포탈을 맞춘다. 바뀐 것이 없으면 아무것도 하지 않는다. */
  private syncAdventurePortals() {
    if (!isAdventure(this.mapId) || this.traveling || !this.world) return;
    // 이번 판에 이긴 수문장·보스·중간 보스는 치우고 그 칸을 연다(몬스터 칸을 다시 막음, 바뀔 때만)
    if (this.advField?.syncBeaten()) this.world.setMonsterTiles(this.advField.monsters);
    if (!this.swapPortals(this.visiblePortals(this.mapId))) {
      for (const { portal, tag } of this.portalSprites) if (portal.adventure === 'zone') this.paintZonePortal(tag, portal);
      return;
    }
    this.clearAdventurePortals();
  }

  /** 이 맵의 포탈을 want로 바꾼다. 그대로면 아무것도 하지 않고 false */
  private swapPortals(want: readonly Portal[]) {
    const key = (p: Portal) => `${p.x},${p.y},${p.to}`;
    const have = new Set(this.world.portals.map(key));
    const next = new Set(want.map(key));
    if (have.size === next.size && [...next].every((k) => have.has(k))) return false;
    for (const sprite of this.portalSprites.filter(({ portal }) => !next.has(key(portal)))) {
      sprite.image.destroy();
      this.tags.remove(sprite.tag);
    }
    this.portalSprites = this.portalSprites.filter(({ portal }) => next.has(key(portal)));
    for (const portal of want) if (!have.has(key(portal)) && showsPortal(portal)) this.portalSprites.push(this.addPortalSprite(portal));
    this.world.setPortals(want);
    this.keepClear.guard(
      this.portalSprites.map(({ image }) => image),
      this.portalFrameSets(),
    );
    return true;
  }

  /** 막혔던 이음이 열리거나 닫혔다(plainTrip.ts, mapLinks.ts setGates): 이 맵의 포탈, 길 끝 이름, 미니맵의 이름을 맞춘다 */
  private relinkMap() {
    if (!this.world || !isPlainMap(this.mapId) || !this.swapPortals(this.visiblePortals(this.mapId))) return;
    const old = new Set(this.wayEnds.map(({ sign }) => sign));
    for (const { tag } of old) {
      this.tags.remove(tag);
      this.signBases.delete(tag);
    }
    this.signs = this.signs.filter((sign) => !old.has(sign));
    this.wayRocks = [];
    this.hillPostKey = -1;
    this.showWayEnds(this.mapId);
    this.showMapWays(this.mapId);
  }

  /** 미니맵에 적는 길 끝과 쉼터의 이름 */
  private showMapWays(id: MapId) {
    this.minimap.setWays(
      [...wayEnds(id).map(({ name, at }) => ({ name, x: at[0], y: at[1] })), ...(PLAIN_CAMPS[id]?.cells ?? []).map(([x, y]) => ({ name: '쉼터', x: x + 0.5, y: y + 0.5 }))],
      id === DEFAULT_MAP ? isTownRoad : null,
    );
  }

  /** 포탈 그림마다 돌아가는 그림 8장(keepClear가 덮는지 볼 때 모두 본다, 2026-12-12) */
  private portalFrameSets() {
    return new Map(
      this.portalSprites.map(({ portal, image }) => [image, Array.from({ length: PORTAL_FRAMES }, (_, f) => this.textures.getFrame(this.portalTexture(portal, f)))] as const),
    );
  }

  /** 입구 맵 지역 포탈 이름표 두 줄(디자인 세션 시안): "1 평원" / "Lv. 1 ~ 5,200". 이길 확률 색은 없앴다(2026-11-18 사용자). */
  private paintZonePortal(tag: string, portal: Portal) {
    const view = this.adventure.view;
    const i = view ? view.zones.findIndex((z) => z.map === portal.to) : -1;
    const zone = view?.zones[i];
    if (!zone) return;
    this.tags.setLines(tag, `${i + 1} ${zone.name}`, `Lv. ${bigText(zone.first)} ~ ${bigText(zone.bossLevel)}`);
  }

  /**
   * 농장 울타리 488조각(2026-11-16 농장 꾸밈, farmLayout.ts). 바뀌지 않는 그림이라 맵에 들어올 때 한 번 놓는다.
   * 1×1 소품처럼 그림 아래 꼭짓점을 칸 앞 꼭짓점에 맞추고, 깊이는 그 칸에 선 사람·작물보다 조금 뒤(depthOf − 5)다.
   * 블록처럼 덩어리(BlockChunks)에 넣어 화면 밖 조각은 표시 목록에서 뺀다.
   */
  private showFences() {
    this.spriteTexture('farm-fence');
    this.spriteTexture('farm-fence-x');
    farmFenceSheet(this);
    const fences = this.world.map.fences.map((edge) => {
      const fence = this.add.image(0, 0, 'farm-fence').setOrigin(0, 0);
      this.placeFence(fence, edge);
      this.mapImages.push(fence);
      this.blockChunks.add(fence, edge.x, edge.y);
      return { fence, edge };
    });
    // 화면을 돌리면(2026-12-06 Q/E 2부) 월드 변을 지금 보기의 변으로 옮겨 그림(뒤-오른쪽 변 / 뒤-왼쪽 변)과 자리를 다시 고른다.
    this.viewRelayout.push(() => {
      for (const { fence, edge } of fences) this.placeFence(fence, edge);
    });
  }

  /**
   * 울타리 한 조각: 월드 칸 (x, y)의 위쪽 변(top, 뒤-오른쪽) 또는 왼쪽 변(left, 뒤-왼쪽)을 지금 보기의 칸 변으로 옮겨 놓는다.
   * 회전 0이면 예전 셈 그대로다(그림 아래 꼭짓점이 칸 앞 꼭짓점, 깊이는 그 칸에 선 사람보다 조금 뒤).
   */
  private placeFence(fence: Phaser.GameObjects.Image, { x, y, side, look }: FenceEdge) {
    const a = toView(x, y);
    const b = side === 'top' ? toView(x + 1, y) : toView(x, y + 1);
    const vx = Math.min(a.x, b.x);
    const vy = Math.min(a.y, b.y);
    const name = a.y === b.y ? 'farm-fence' : 'farm-fence-x';
    // 구획 울타리(2026-12-24): 종류와 꾸밈이 든 시트의 프레임
    if (look !== undefined) fence.setTexture(farmFenceSheet(this), `${look}-${a.y === b.y ? 0 : 1}`);
    else if (fence.texture.key !== name) fence.setTexture(name);
    const left = projectView(vx, vy + 1).x - Math.floor((fence.width - TILE_W) / 2);
    const top = projectView(vx + 1, vy + 1).y - fence.height;
    fence.setPosition(left, top).setDepth(100 + (vx + vy) * 10 - 5);
  }

  /**
   * 시작마을 TZ2 가구와 이어지는 난간(2026-12-12, townPlan.ts TOWN_FURNITURE·TOWN_RAILS): 방 꾸미기 블록 그림을 블록과 같은 길로 그린다.
   * 가구는 dressBlock(보기를 돌리면 그 방향 그림), 난간은 이웃 난간·건물 쪽으로 팔을 뻗은 이음 그림(dressTownRail)이다.
   * 화면 밖 덩어리는 표시 목록에서 빼고(BlockChunks), 돌린 보기에서 포탈·문·NPC를 덮으면 반투명(keepViewClear)이다.
   * 내 캐릭터 가림 검사(CoverFader)에는 가구만 넣는다. 난간은 14px로 낮아 뒤에 선 몸을 가리지 않는다(제가 정한 것).
   */
  private showTownFurniture() {
    const placed: { image: Phaser.GameObjects.Image; dress: () => void; x: number; y: number }[] = [];
    const snowLater: (() => void)[] = [];
    // 플레이어가 지운 가구·난간 칸(2026-12-13, townDecor.ts)은 그리지 않는다. 남은 것은 지울 수 있게 decorViews에 둔다.
    for (const { id, x, y } of TOWN_FURNITURE) {
      if (isDecorGone(decorKey(x, y))) continue;
      const image = this.add.image(0, 0, '__DEFAULT');
      // 겨울에 눈 판이 없는 꾸밈 블록(언덕 맵 꽃·나무 등)에는 눈을 얹은 사본을 쓴다(2026-12-24, 프레임마다 한 번 만듦).
      const snowy = SNOW && isTownSnowBlock(id);
      // 눈 사본을 만드는 일은 맵에 들어오는 프레임을 길게 하지 않게 다음 프레임으로 미룬다(snowLater).
      let snowReady = false;
      const dress = () => {
        this.dressBlock(image, id, x, y);
        if (snowy && snowReady) this.snowOver(image, true);
      };
      dress();
      if (snowy) {
        snowLater.push(() => {
          snowReady = true;
          if (image.active) this.snowOver(image, true);
        });
      }
      this.covers.add([image]);
      placed.push({ image, dress, x, y });
    }
    for (const [style, cells] of TOWN_RAILS) {
      for (const [x, y] of cells) {
        if (isDecorGone(decorKey(x, y))) continue;
        const image = this.add.image(0, 0, '__DEFAULT');
        const dress = () => this.dressTownRail(image, style, x, y);
        dress();
        placed.push({ image, dress, x, y });
        this.railDress.set(decorKey(x, y), dress);
      }
    }
    for (const { image, x, y } of placed) {
      this.mapImages.push(image);
      this.viewCovers.push(image);
      this.blockChunks.add(image, x, y);
      if (TOWN_DECOR.has(decorKey(x, y))) this.decorViews.set(decorKey(x, y), { images: () => [image], hide: () => this.hideDecorImage(image, { x, y }) });
    }
    this.viewRelayout.push(() => {
      for (const { dress } of placed) dress();
    });
    if (snowLater.length) this.time.delayedCall(0, () => snowLater.forEach((run) => run()));
  }

  /**
   * 지운 장식 그림 하나를 감춘다(2026-12-13): 내 캐릭터 가림·돌린 보기 반투명·도는 애니메이션·화면 밖 덩어리(chunk를 주면)에서 빼고 표시 목록에서도 뺀다.
   * 보기를 돌릴 때 다시 입히는 함수가 이 그림을 계속 만지므로 지우지 않고 감춰 둔다(맵을 떠날 때 다른 맵 그림과 함께 지움).
   */
  private hideDecorImage(image: Phaser.GameObjects.Image, chunk?: Tile) {
    this.covers.remove(image);
    this.viewCovers = this.viewCovers.filter((other) => other !== image);
    this.turnRigs.delete(image);
    if (chunk) this.blockChunks.remove(image, chunk.x, chunk.y);
    image.setVisible(false).setAlpha(0).removeFromDisplayList();
  }

  /**
   * 시작마을 장식 하나를 지금 그린 마을에서 치운다(내가 지웠거나 Realtime으로 받음, 2026-12-13 townDecor.ts). 이미 치웠거나 시작마을이 아니면 false.
   * 그림을 감추고, 난간이면 이웃 난간 팔을 거두고, 가로등이면 빛을 끄고, 칸을 걸을 수 있게(쓰임·가림이 아닌 칸은 블록도) 한다.
   * 그 자리에 앉아 있던 나는 일어나고, 주민·행인은 그 자리를 빈 자리로 보지 않는다(seatTakenAt). 지울 때만 돈다.
   */
  private dropTownDecor(key: string) {
    if (this.mapId !== DEFAULT_MAP || !this.world || !markDecorGone(key)) return false;
    const decor = TOWN_DECOR.get(key)!;
    this.decorViews.get(key)?.hide();
    this.decorViews.delete(key);
    if (decor.kind === 'rail') {
      this.railDress.delete(key);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) this.railDress.get(decorKey(decor.x + dx, decor.y + dy))?.();
    }
    if (decor.kind === 'prop') this.glows.removeFixedAt(decor.x, decor.y);
    this.world.openDecor(decorCells(decor), decorFreedCells(decor));
    if (this.hoveredDecor?.key === key) this.hoveredDecor = null;
    this.checkSeats();
    return true;
  }

  /** 누가 시작마을 장식을 지웠다(Realtime, session.ts) */
  onDecorRemoved(key: string) {
    addDecorRemoved(key);
    this.dropTownDecor(key);
  }

  /** 시작마을에서 지운 장식 모두(채널에 든 뒤): 아직 치우지 않은 것만 치운다. 되살린 것은 다음에 그릴 때 돌아온다 */
  onDecorLoaded(keys: string[]) {
    if (this.mapId === DEFAULT_MAP && !this.borders.size) this.showBorders();
    setDecorRemoved(keys);
    for (const key of pendingDecor()) this.dropTownDecor(key);
  }

  /**
   * 맵 좌표 (wx, wy)의 그림이 덮은 지울 수 있는 장식(앞 것 먼저). 시작마을에서만 본다.
   * 그림이 칸 위로 솟으니 가리킨 칸에서 화면 앞쪽(보기 칸 +x·+y)으로 몇 칸까지의 장식 그림을 불투명 픽셀로 견준다.
   * 포인터 자리·보기·장식 상태가 그대로면 지난 답을 쓴다(매 프레임 부르지만 걷거나 마우스를 움직일 때만 셈).
   */
  private decorAtPoint(wx: number, wy: number): TownDecor | null {
    if (this.mapId !== DEFAULT_MAP || !this.decorViews.size) return null;
    const cache = `${Math.round(wx)},${Math.round(wy)},${viewTurn()},${decorEpoch}`;
    if (cache === this.decorHoverKey) return this.decorHoverHit;
    this.decorHoverKey = cache;
    const g = worldToGrid(wx, wy);
    const v = viewCell(Math.floor(g.gx), Math.floor(g.gy));
    let best: { decor: TownDecor; depth: number } | null = null;
    const seen = new Set<string>();
    for (let j = -1; j <= DECOR_HIT_REACH; j++) {
      for (let i = -1; i <= DECOR_HIT_REACH; i++) {
        const { x, y } = worldCell(v.x + i, v.y + j);
        const decor = decorAt(x, y);
        if (!decor || seen.has(decor.key)) continue;
        seen.add(decor.key);
        const view = this.decorViews.get(decor.key);
        if (!view) continue;
        for (const image of view.images()) {
          if ((!best || image.depth > best.depth) && this.imageHit(image, wx, wy)) best = { decor, depth: image.depth };
        }
      }
    }
    this.decorHoverHit = best?.decor ?? null;
    return this.decorHoverHit;
  }

  /** 맵 좌표가 그림의 불투명한 픽셀 위인지(뒤집기·크기 반영) */
  private imageHit(image: Phaser.GameObjects.Image, wx: number, wy: number) {
    if (!image.visible || !image.scene) return false;
    const sx = image.scaleX || 1;
    const sy = image.scaleY || 1;
    const lx = Math.floor((wx - image.x) / sx + image.displayOriginX);
    const ly = Math.floor((wy - image.y) / sy + image.displayOriginY);
    if (lx < 0 || ly < 0 || lx >= image.width || ly >= image.height) return false;
    return opaqueAt(image.frame, image.flipX ? image.width - 1 - lx : lx, ly);
  }

  /** 가리킨 장식이 손 닿는 칸에 있으면 그 장식(블록 회수와 같은 범위) */
  private reachableDecor(): TownDecor | null {
    const decor = this.hoveredDecor;
    return decor && !isDecorGone(decor.key) && decorCells(decor).some((cell) => inBuildReach(this.me.tile, cell)) ? decor : null;
  }

  /** 가리킨 시작마을 장식을 지운다(블록 회수와 같은 조작: 우클릭, 휴대폰 길게 누르기, 2026-12-13). 가방은 그대로다 */
  private async removeHoveredDecor() {
    const decor = this.reachableDecor();
    if (!decor || this.decorRemoving === decor.key) return;
    this.decorRemoving = decor.key;
    const removed = await this.session.removeDecor(decor.x, decor.y).finally(() => (this.decorRemoving = null));
    if (!removed || this.mapId !== DEFAULT_MAP) return;
    addDecorRemoved(decor.key);
    this.dropTownDecor(decor.key);
    sound.play('block_remove');
  }

  /**
   * 구운 시작마을 바닥 그림(방향 r)에 지운 바닥 칸을 맨땅으로 칠하고, 맞닿은 포장 칸에 경계석을 그린다
   * (FloorBaker가 나눠 굽는 단계들: 무늬 되살리기 한 번, 맨땅 24칸마다 한 번 쉼, 경계석 무늬 되살리기 한 번, 경계석 24칸마다 한 번 쉼).
   * 칠한 칸을 적어 두고, 굽는 사이에 지운 칸은 다 구운 뒤(floorBaked) GPU 텍스처에 고친다.
   */
  private *paintFieldBare(canvas: HTMLCanvasElement, r: number): Generator<void, void, void> {
    const painted = new Set<string>();
    if (floorGoneKeys().size) {
      warmBare(SNOW);
      yield;
    }
    const keys = [...floorGoneKeys()];
    for (let i = 0; i < keys.length; i += 24) {
      const part = keys.slice(i, i + 24);
      if (paintBare(canvas, part.map((key) => key.split(',').map(Number) as [number, number]), r, SNOW)) for (const key of part) painted.add(key);
      yield;
    }
    this.fieldPainted.set(r, painted);
    const cover = new Set([...painted].filter((key) => this.curbCovered(...(key.split(',').map(Number) as [number, number]))));
    this.fieldCover.set(r, cover);
    const near = new Map<string, [number, number]>();
    for (const [x, y] of [...painted].map((key) => key.split(',').map(Number) as [number, number])) {
      for (const cell of curbNeighbours(x, y)) if (!painted.has(`${cell[0]},${cell[1]}`)) near.set(`${cell[0]},${cell[1]}`, cell);
    }
    if (!near.size || !warmCurb(SNOW)) return;
    yield;
    const gone = (x: number, y: number) => painted.has(`${x},${y}`);
    const covered = (x: number, y: number) => cover.has(`${x},${y}`);
    const cells = [...near.values()];
    for (let i = 0; i < cells.length; i += 24) {
      if (i) yield;
      paintCurbs(canvas, cells.slice(i, i + 24), r, SNOW, gone, covered);
    }
  }

  /** 시작마을을 다시 그리기 전: 바닥 그림에 칠한 맨땅 가운데 지금은 지운 것이 아닌 칸(운영에서 되살림)이 있으면 그 그림을 버린다 */
  private checkFieldBare() {
    const gone = floorGoneKeys();
    for (let r = 0; r < 4; r++) {
      const painted = this.fieldPainted.get(r);
      if (!painted || [...painted].every((key) => gone.has(key))) continue;
      removeFloorTexture(this.textures, fieldKey(r));
      removeFloorTexture(this.textures, fieldKey(r) + '-moon');
      this.fieldPainted.delete(r);
      this.fieldCover.delete(r);
    }
  }

  /**
   * 방향 r 바닥 그림이 올라가 있으면, 아직 맨땅으로 칠하지 않은 지운 바닥 칸을 GPU 텍스처에 고치고,
   * 포장 바닥 타일이 깔리거나 치워진 지운 칸(굽는 사이에 바뀐 것 포함) 둘레 경계석을 고친다.
   */
  private syncFieldBare(r: number) {
    const key = this.fieldTextureKey(r);
    if (!this.textures.exists(key)) return;
    const painted = this.fieldPainted.get(r) ?? new Set<string>();
    const cover = this.fieldCover.get(r) ?? new Set<string>();
    for (const cell of floorGoneKeys()) {
      if (painted.has(cell)) continue;
      painted.add(cell);
      if (!this.patchFieldBare(key, r, cell, painted)) painted.delete(cell);
      // 새로 칠한 칸 쪽 경계석은 지금 깔린 타일대로 그렸다
      else if (this.curbCovered(...(cell.split(',').map(Number) as [number, number]))) cover.add(cell);
    }
    this.fieldPainted.set(r, painted);
    for (const cell of painted) {
      const [x, y] = cell.split(',').map(Number);
      const now = this.curbCovered(x, y);
      if (now === cover.has(cell)) continue;
      // 타일을 치웠으면 그 쪽 경계석을 바로 다시 그리고, 깔았으면 원래 그림 픽셀을 받아 띠를 지운다
      if (now) {
        cover.add(cell);
        this.restoreCurbs(key, r, cell);
      } else {
        cover.delete(cell);
        this.writeField(key, this.curbParts(r, x, y, painted));
      }
    }
    this.fieldCover.set(r, cover);
  }

  /** 지운 칸 (x, y)의 네 이웃 포장 칸 경계석 픽셀 구간(back이 있으면 포장 타일이 깔린 그 칸 쪽 띠를 원래 그림 픽셀로 되돌림) */
  private curbParts(r: number, x: number, y: number, painted: ReadonlySet<string>, back?: CurbBack) {
    const gone = (gx: number, gy: number) => painted.has(`${gx},${gy}`);
    const parts: { box: ReturnType<typeof bareBox>; rows: BareRow[] }[] = [];
    for (const [nx, ny] of curbNeighbours(x, y)) {
      const rows = curbRows(nx, ny, r, SNOW, gone, this.curbCovered, back);
      if (rows?.length) parts.push({ box: bareBox(nx, ny, r), rows });
    }
    return parts;
  }

  /**
   * 포장 타일이 깔린 지운 칸 둘레의 그려 둔 경계석을 지운다: 원래 바닥 그림 파일(브라우저 캐시)을 메인 스레드 밖에서 풀어(약 35ms 뒤 도착)
   * 그 둘레 64 × 32 픽셀을 잘라 와(칸마다 0.1ms 이하) 띠 자리를 원래 픽셀로 고친다. 받는 동안 같은 방향에 생긴 칸은 함께 고친다.
   * 받는 사이 타일이 다시 치워졌거나 바닥 그림을 새로 구웠으면(구울 때 이미 뺌) 하지 않는다.
   */
  private restoreCurbs(key: string, r: number, cell: string) {
    const waiting = this.curbBackWait.get(r);
    if (waiting) {
      waiting.add(cell);
      return;
    }
    const cells = new Set([cell]);
    this.curbBackWait.set(r, cells);
    const source = this.textures.get(key).source[0];
    fieldFiles(fieldSprite(r))
      .then(([blob]) => createImageBitmap(blob))
      .then((bitmap) => {
        this.curbBackWait.delete(r);
        try {
          const cover = this.fieldCover.get(r);
          const painted = this.fieldPainted.get(r);
          if (!cover || !painted || !this.textures.exists(key) || this.textures.get(key).source[0] !== source) return;
          const canvas = document.createElement('canvas');
          canvas.width = TILE_W * 2;
          canvas.height = TILE_H * 2;
          const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
          for (const c of cells) {
            if (!cover.has(c)) continue;
            const [x, y] = c.split(',').map(Number);
            const box = curbBackBox(x, y, r);
            ctx.clearRect(0, 0, box.w, box.h);
            ctx.drawImage(bitmap, box.x, box.y, box.w, box.h, 0, 0, box.w, box.h);
            const data = ctx.getImageData(0, 0, box.w, box.h).data;
            this.writeField(key, this.curbParts(r, x, y, painted, { cell: [x, y], x: box.x, y: box.y, w: box.w, data }));
          }
        } finally {
          bitmap.close();
        }
      })
      .catch(() => this.curbBackWait.delete(r));
  }

  /**
   * 올린 바닥 그림 텍스처에 픽셀 구간들을 고쳐 쓴다: 그 구간(칸마다 16줄 이하, 줄마다 32px 이하)만 GPU에 다시 올린다(texSubImage2D).
   * 텍스처는 위아래를 뒤집어 담겨 있다(FloorBaker의 뒤집은 ImageBitmap, 캔버스로 올린 것도 같음). 캔버스로 올린 것은 캔버스에도 칠한다.
   */
  private writeField(key: string, parts: readonly { box: ReturnType<typeof bareBox>; rows: readonly BareRow[] }[]) {
    const source = this.textures.get(key).source[0];
    const renderer = this.renderer;
    if (!source || !(renderer instanceof Phaser.Renderer.WebGL.WebGLRenderer) || !source.glTexture) return false;
    if (!parts.length) return true;
    const canvas = source.image instanceof HTMLCanvasElement ? source.image : null;
    const gl = renderer.gl;
    renderer.glTextureUnits.bind(source.glTexture, 0);
    renderer.glWrapper.updateTexturing({ texturing: { flipY: false, premultiplyAlpha: false } });
    const dx = this.groundOffsets.has(key) ? CAMERA_PAD_X : 0;
    const dy = this.groundOffsets.has(key) ? CAMERA_PAD_Y : 0;
    const ctx = canvas?.getContext('2d');
    ctx?.save();
    ctx?.translate(dx, dy);
    for (const part of parts) {
      if (canvas) drawRows(canvas, part.box, part.rows);
      for (const row of part.rows) gl.texSubImage2D(gl.TEXTURE_2D, 0, row.x + dx, source.height - 1 - row.y - dy, row.data.length / 4, 1, gl.RGBA, gl.UNSIGNED_BYTE, row.data);
    }
    ctx?.restore();
    return true;
  }

  /** 시작마을 지운 바닥 칸에 바닥 타일이 깔리거나 치워졌다(내가 놓음·Realtime·처음 불러옴): 그 둘레 경계석을 고친다 */
  private floorTileChanged(x: number, y: number) {
    if (this.mapId !== DEFAULT_MAP || !floorGoneAt(x, y)) return;
    // 블록을 한꺼번에 그리는 중이면 다 그린 뒤 한 번만 고친다(onBlocksLoaded)
    if (this.loadingBlocks) this.curbTilesDirty = true;
    else for (let r = 0; r < 4; r++) this.syncFieldBare(r);
  }

  /** onBlocksLoaded 동안 지운 바닥 칸의 바닥 타일이 바뀌었다 */
  private curbTilesDirty = false;

  /**
   * 올린 바닥 그림 텍스처의 한 칸을 맨땅으로 고치고, 맞닿은 포장 칸에 그 쪽 경계석을 그린다(writeField: 고친 픽셀 줄만 GPU에 다시 올림).
   * painted는 이 바닥 그림에서 지운 칸(cell 포함).
   */
  private patchFieldBare(key: string, r: number, cell: string, painted: ReadonlySet<string>) {
    const [x, y] = cell.split(',').map(Number);
    const rows = bareRows(x, y, r, SNOW);
    if (!rows) return false;
    return this.writeField(key, [{ box: bareBox(x, y, r), rows }, ...this.curbParts(r, x, y, painted)]);
  }

  /** 시작마을 깔린 바닥 한 칸을 지금 그린 마을에서 맨땅으로 바꾼다(내가 지웠거나 Realtime으로 받음). 지울 때만 돈다 */
  private dropTownFloor(key: string) {
    if (this.mapId !== DEFAULT_MAP || !this.world || !markFloorGone(key)) return false;
    for (let r = 0; r < 4; r++) this.syncFieldBare(r);
    return true;
  }

  /** 누가 시작마을 바닥 한 칸을 지웠다(Realtime, session.ts) */
  onFloorRemoved(key: string) {
    addFloorRemoved(key);
    this.dropTownFloor(key);
  }

  /** 시작마을에서 지운 바닥 모두(채널에 든 뒤): 아직 칠하지 않은 것만 칠한다. 되살린 것은 다음에 그릴 때 돌아온다 */
  onFloorLoaded(keys: string[]) {
    setFloorRemoved(keys);
    for (const key of pendingFloor()) this.dropTownFloor(key);
  }

  /** 가리킨 바닥 칸이 지울 수 있는 깔린 바닥이면 그 칸(장식 그림을 가리키면 장식이 먼저라 없음). 블록이 있으면 없음 */
  private floorTarget(): Tile | null {
    const cell = this.hoveredGround;
    if (this.mapId !== DEFAULT_MAP || !cell || this.hoveredDecor || this.hoveredBlock || this.hoveredWall) return null;
    if (!floorRemovableAt(cell.x, cell.y) || this.world.isOccupied(cell.x, cell.y)) return null;
    return cell;
  }

  /** 가리킨 지울 수 있는 바닥이 손 닿는 칸이면 그 칸(블록 회수와 같은 범위) */
  private reachableFloor(): Tile | null {
    const cell = this.floorTarget();
    return cell && inBuildReach(this.me.tile, cell) ? cell : null;
  }

  /** 가리킨 시작마을 깔린 바닥 한 칸을 지운다(블록 회수와 같은 조작, 2026-12-13 PM 덧붙임). 가방은 그대로다 */
  private async removeHoveredFloor() {
    const cell = this.reachableFloor();
    if (!cell) return;
    const key = decorKey(cell.x, cell.y);
    if (this.floorRemoving === key) return;
    this.floorRemoving = key;
    const removed = await this.session.removeFloor(cell.x, cell.y).finally(() => (this.floorRemoving = null));
    if (!removed || this.mapId !== DEFAULT_MAP) return;
    addFloorRemoved(key);
    this.dropTownFloor(key);
    sound.play('block_remove');
  }

  /** 마을 난간 한 칸: 이음 비트(월드)를 지금 보기로 돌린 그림을 칸 가운데에 그 칸 깊이로 세운다(놓는 난간 블록과 같은 그림·자리). */
  private dressTownRail(image: Phaser.GameObjects.Image, style: string, x: number, y: number) {
    ensureRoomTextures(this);
    const mask = viewMask(townRailMask(x, y, decorGoneAt));
    const [, , w, h, ax, ay] = wallFrame(style, mask);
    const c = tileCenter(x, y);
    return keepDepth(image.setTexture(wallSheet(style), `${style}:${mask}`).setOrigin(ax / w, ay / h).setPosition(c.x, c.y), areaDepth(x, y, 1, 1));
  }

  /** 작업장의 장식 벽 */
  private showWalls() {
    for (const { x, y, id } of this.world.map.walls) {
      this.mapImages.push(this.dressBlock(this.add.image(0, 0, `block-${id}`), id, x, y));
    }
  }

  /** 아이티공간 층 그림: 바닥과 뒤쪽 벽을 한 장에 담았다. 층마다 처음 들어갈 때 한 번만 그린다. */
  private showInterior(id: TowerId) {
    if (id === 'campfire') {
      this.showCampMap();
      return;
    }
    const [x0, y0] = FLOORS[id].area;
    // 화면을 돌렸으면(빌라 방) 바닥 뒤쪽 모서리는 보기 사각형의 모서리다. 회전 0이면 gridToWorld(x0, y0)와 같다.
    const turn = viewTurn();
    const size = this.world.map.size;
    const view = interiorView(FLOORS[id].area, turn, size).view;
    const { left, top } = interiorOrigin(id, projectView(view[0], view[1]), turn, size);
    // 시작마을로 나가는 문(2026-11-28, 상점·대장간·노동청·농협·도박장·거래소·아이티공간 1층·빌라 로비)
    this.showExitDoor(id, gridToWorld(x0, y0));
    if (id === 'balcony' || id === 'balcony4') {
      this.showBalcony(id, gridToWorld(x0, y0));
      return;
    }
    if (id === 'villa1' || id === 'villa2' || id === 'villa3') {
      this.showVillaFloor(id, gridToWorld(x0, y0), left, top);
      return;
    }
    // 빌라 방 열은 넓이가 같아 빈방 그림 한 장을 같이 쓴다. 돌린 방향마다 한 장씩이다(Q/E, 처음 쓸 때 또는 들어온 뒤 쉬는 프레임에 굽는다).
    const key = isVillaRoom(id) ? villaRoomKey(turn) : interiorKey(id, turn);
    this.syncRoomViews();
    if (!this.textures.exists(key)) this.textures.addCanvas(key, paintInterior(id, turn, size));
    const floor = this.add.image(left, top, key).setOrigin(0, 0).setDepth(DEPTH_INTERIOR);
    this.mapImages.push(floor);
    this.interiorFloor = floor;
    if (id === 'rooftop' || id === 'stairs') this.showCityView(id, gridToWorld(x0, y0), floor);
    if (id === 'tower4') {
      // 4층 발코니 문(2026-11-27): 7층 빈방 발코니 문과 같은 자리 셈·깊이. 그림은 그 시간대 바깥이 유리에 비친 한 벌만 읽는다.
      // 화면을 돌리면(2026-12-06 Q/E 1.5단계) 빌라 방 현관문과 같은 셈으로 붙인다: 회전 3은 왼쪽 뒤 벽에 뒤집어, 회전 1·2는 숨기고 앞 턱에 문틀 조각.
      const corner = gridToWorld(x0, y0);
      this.phaseArt.use(['balcony4-door-room']);
      const image = this.phaseArt.bind(
        this.add
          .image(corner.x + TOWER4_DOOR.u, corner.y + Math.floor(TOWER4_DOOR.u / 2) - TOWER4_DOOR.top, CITY_BLANK, '0')
          .setOrigin(0, 0)
          .setDepth(DEPTH_FLOOR_TILE - 0.01),
        'balcony4-door-room',
      );
      this.mapImages.push(image);
      this.walkDoors.push(new WalkDoor([image], this.world.portals.filter((p) => p.door)));
      const place = () => this.placeBackDoor(image, TOWER4_DOOR, FLOORS.tower4.area);
      if (turn) place();
      this.viewRelayout.push(place);
    }
    if (isCityRoom(id)) {
      // 자료로 더한 방의 방 문(2026-12-24 건물 틀, cityRooms.ts): 빌라 방 현관문과 같은 그림·같은 셈으로 뒤 오른쪽 벽에 붙인다.
      const area = FLOORS[id as TowerId].area;
      for (const door of roomBackDoors(id)) {
        const sheet = door.sheet && sprite(door.sheet);
        const size = sheet ? { w: sheet.width / 4, h: sheet.height } : WALK_DOOR_SIZE;
        const name = ensureWalkDoorTexture(this, door.sheet ?? CITY_ROOMS[id].doorArt ?? 'villa/door-room-frames', size);
        const image = this.add.image(0, 0, name, '0').setOrigin(0, 0).setDepth(DEPTH_FLOOR_TILE - 0.01);
        this.mapImages.push(image);
        this.walkDoors.push(new WalkDoor([image], this.world.portals.filter((p) => p.door && !p.front && p.to === door.to), undefined, size));
        // 성 안의 독립 아치는 벽이 사라지는 앞쪽에서도 문턱에 세운다.
        if (door.sheet) this.covers.add([image]);
        const place = () => {
          if (!door.sheet) return this.placeBackDoor(image, door, area);
          const at = gridToWorld(door.x[0] + 1, area[1]);
          const side = viewDir(0, -1);
          const back = side.dx < 0 || side.dy < 0;
          image.setFlipX(side.dx !== 0).setPosition(at.x - size.w / 2, at.y - size.h + Math.floor(size.w / 4))
            .setDepth(back ? DEPTH_FLOOR_TILE - 0.01 : Math.max(...door.x.map((x) => depthOf(x, area[1] - 1))) + 2);
        };
        place();
        this.viewRelayout.push(place);
      }
    }
    if (id === 'annex') {
      // 발코니 문: 뒤쪽 오른쪽 벽에 붙인 그림(여닫힘 네 장). 벽지·벽걸이(0.52~0.54)보다 앞, 바닥 타일(0.58)보다 뒤에 그린다.
      const corner = gridToWorld(x0, y0);
      const name = ensureWalkDoorTexture(this, 'balcony/door-room-frames');
      const image = this.add
        .image(corner.x + ANNEX_DOOR.u, corner.y + Math.floor(ANNEX_DOOR.u / 2) - ANNEX_DOOR.top, name, '0')
        .setOrigin(0, 0)
        .setDepth(DEPTH_FLOOR_TILE - 0.01);
      this.mapImages.push(image);
      this.walkDoors.push(new WalkDoor([image], this.world.portals.filter((p) => p.door)));
      // 화면을 돌리면(2026-12-07) 4층 발코니 문과 같은 셈으로 붙인다: 회전 3은 왼쪽 뒤 벽에 뒤집어, 회전 1·2는 숨기고 앞 턱에 문틀 조각.
      const place = () => this.placeBackDoor(image, ANNEX_DOOR, FLOORS.annex.area);
      if (turn) place();
      this.viewRelayout.push(place);
    }
    if (isVillaRoom(id)) {
      // 빌라 방 현관문(오른쪽 뒤 벽 x 18·19): 빈방 발코니 문과 같은 셈·깊이, 너머는 밝은 복도(디자인 세션 11). 자리는 화면 회전마다 placeVillaDoor가 정한다.
      const name = ensureWalkDoorTexture(this, 'villa/door-room-frames');
      const image = this.add.image(0, 0, name, '0').setOrigin(0, 0).setDepth(DEPTH_FLOOR_TILE - 0.01);
      this.mapImages.push(image);
      this.villaDoorImage = image;
      this.placeVillaDoor();
      this.walkDoors.push(new WalkDoor([image], this.world.portals.filter((p) => p.door)));
      this.prebakeVillaRoom(id);
    }
    for (const { x, y } of this.world.map.railings) {
      const rail = this.addMapArt('railing', paintRailing, x, y);
      // 바깥 계단 앞 난간도 계단 바닥과 같이 시간대 색을 곱한다(밤에 난간만 밝게 뜨지 않게, 제가 정한 것).
      if (id === 'stairs') this.floorTinted.push(rail);
      // 7층 난간 줄은 월드 x로 놓였다. 화면을 90·270도 돌리면 보기 y로 놓이므로 좌우를 뒤집는다(기준점도 거울 자리, 2026-12-06).
      if (TURN_FLOORS.has(id)) {
        const art = this.paintedArt.get('railing')!;
        this.anchorToCell(rail, x, y, () => {
          const flip = viewTurn() % 2 === 1;
          rail.setFlipX(flip).setOrigin((flip ? art.canvas.width - art.ax : art.ax) / art.canvas.width, art.ay / art.canvas.height);
        });
      }
    }
    this.showPartitions();
    if (id === 'tower1') {
      const sign = gridToWorld(CAFE_SIGN.x + 0.5, CAFE_SIGN.y);
      this.addSign("ITS'room", sign.x, sign.y - CAFE_SIGN.lift);
      this.anchorWallTag(`sign-ITS'room`, CAFE_SIGN.x + 0.5, CAFE_SIGN.y, CAFE_SIGN.lift);
    }
    if (id === 'casino') {
      const sign = gridToWorld(CASINO_SIGN.x, CASINO_SIGN.y);
      this.addSign(MAPS.casino.name, sign.x, sign.y - CASINO_SIGN.lift);
      this.anchorWallTag(`sign-${MAPS.casino.name}`, CASINO_SIGN.x, CASINO_SIGN.y, CASINO_SIGN.lift);
    }
    if (id === 'exchange') this.showTickers();
  }

  /**
   * 돌릴 수 있는 층에서 칸 (x, y)에 선 그림(나무·화분·탁자·난간): 화면을 돌리면 칸 가운데 자리와 깊이를 다시 맞춘다. also는 그 뒤에 더 할 일.
   * 돌린 화면에서 포탈·문·NPC를 덮는지 다시 보는 그림에도 넣는다(keepViewClear).
   */
  /**
   * 1층 카페 가구(2026-12-12 안 B2, cafe.ts CAFE_FURNITURE): 블록 그림을 블록과 같은 길(dressBlock)로 그린다.
   * 보기를 돌리면 그 방향 그림과 깊이로 다시 입히고, 내 캐릭터 가림 검사와 돌린 보기 반투명(keepViewClear) 대상이다.
   */
  private showCafeFurniture(pieces: readonly { id: BlockId; x: number; y: number }[]) {
    // 탁자 위에 얹는 작은 것(2026-12-25): 같은 목록의 가구가 차지한 칸에 적은 얹는 물건(slot 'top')은 그 가구의 윗면 높이만큼 올리고 그 가구 바로 앞 깊이에 그린다.
    const isTopItem = (id: BlockId) => {
      const art = blockArt(id);
      return art.kind === 'room' && art.slot === 'top';
    };
    const tops = new Map<string, { id: BlockId; x: number; y: number; top: number }>();
    for (const { id, x, y } of pieces) {
      const top = topOf(id);
      if (!top || isTopItem(id)) continue;
      const { x0, y0, a, b } = footprintOf(id, x, y);
      for (let j = y0; j < y0 + b; j++) for (let i = x0; i < x0 + a; i++) tops.set(`${i},${j}`, { id, x, y, top });
    }
    for (const { id, x, y } of pieces) {
      const image = this.add.image(0, 0, '__DEFAULT');
      const under = isTopItem(id) ? tops.get(`${x},${y}`) : undefined;
      const dress = () => {
        this.dressBlock(image, id, x, y);
        if (under) image.setY(image.y - under.top).setDepth(this.depthFor(under.id, under.x, under.y, 0, 0, null) + 0.02);
      };
      dress();
      this.mapImages.push(image);
      this.covers.add([image]);
      this.viewRelayout.push(dress);
      this.viewCovers.push(image);
    }
  }

  /**
   * 높낮이가 있는 맵에 붙은 꾸밈(2026-12-19, hillMaps.ts pieces·rails): 시작마을 가구(showTownFurniture)와 같은 길로 블록 그림을 세우되 그 칸의 땅 높이에 놓는다.
   * 빛나는 것은 놓은 조명과 같이 빛난다. 난간은 이웃 난간 쪽으로 저절로 이어진다.
   */
  private showHillPieces({ pieces = [], rails = [], fieldBeds }: HillMap) {
    const add = (image: Phaser.GameObjects.Image, dress: () => void, x: number, y: number, at: () => Point) => {
      dress();
      this.mapImages.push(image);
      this.viewCovers.push(image);
      this.viewRelayout.push(dress);
      this.turnRigs.set(image, () => ({ kind: 'stand', obj: image, at: at() }));
      this.blockChunks.add(image, x, y);
    };
    for (const { id, x, y, look } of pieces) {
      const image = this.add.image(0, 0, '__DEFAULT');
      const { x0, y0, a, b } = footprintOf(id, x, y);
      const lift = this.world.groundLift(x, y);
      const dress = () => {
        this.dressBlock(image, id, x, y);
        const bed = fieldBeds && bedFrames[image.frame.name.replace(/-snow$/, '')];
        if (bed) {
          const { name, width, height } = image.frame;
          const key = this.spriteTexture('field/beds');
          addFrameOnce(this.textures.get(key), name, [bed[0], bed[1], width, height]);
          image.setTexture(key, name);
        } else if (!isFlat(id) && !isRug(id)) this.snowOver(image);
        this.glows.removeBlock(x, y, 0);
        this.glows.addBlock(id, x, y, 0, image.depth, lift, lift, look);
      };
      add(image, dress, x, y, () => gridToWorld(x0 + a / 2, y0 + b / 2));
      if (BLOCKS[id].solid) this.covers.add([image]);
    }
    for (const [style, cells] of rails) {
      const has = new Set(cells.map(([x, y]) => `${x},${y}`));
      for (const [x, y] of cells) {
        let mask = 0;
        for (const [dx, dy, bit] of [[1, 0, NEIGHBOR.px], [-1, 0, NEIGHBOR.nx], [0, 1, NEIGHBOR.py], [0, -1, NEIGHBOR.ny]] as const) {
          if (has.has(`${x + dx},${y + dy}`)) mask |= bit;
        }
        const image = this.add.image(0, 0, '__DEFAULT');
        const dress = () => {
          ensureRoomTextures(this);
          const shown = viewMask(mask);
          const [, , w, h, ax, ay] = wallFrame(style, shown);
          const c = this.standPoint(x, y);
          keepDepth(image.setTexture(wallSheet(style), `${style}:${shown}`).setOrigin(ax / w, ay / h).setPosition(c.x, c.y), depthOf(x, y));
          this.snowOver(image);
        };
        add(image, dress, x, y, () => tileCenter(x, y));
        // 절벽 끝의 난간은 아래 길을 걷는 사람을 가리므로 나를 가릴 때 흐려지게 한다.
        this.covers.add([image]);
      }
    }
  }

  /** 걸어 들어갈 수 있는 키 큰 풀. 그 칸에 선 사람보다 조금 앞이라 다리가 풀에 가린다. */
  private showTallGrass({ tall = [] }: HillMap) {
    for (const { sprite, x, y } of tall) {
      const image = this.addSprite(sprite, x, y);
      const front = () => image.setDepth(depthOf(x, y) + 0.45);
      this.anchorToCell(image, x, y);
      front();
      this.viewRelayout.push(front);
    }
  }

  /** 물과 땅 틈에서 피어오르는 김. 걷는 것도 블록도 막지 않는다. */
  private showSteams({ steams = [] }: HillMap) {
    if (!steams.length) return;
    for (let i = 0; i < STEAM_FRAMES; i++) if (!this.textures.exists(`__steam${i}`)) this.textures.addCanvas(`__steam${i}`, steamArt(i));
    steams.forEach(([x, y, up = 0], i) => {
      const c = this.standPoint(x, y);
      const image = this.add.image(c.x, c.y, `__steam${i % STEAM_FRAMES}`).setDepth(depthOf(x, y));
      image.setOrigin(0.5, 1 + up / image.height);
      this.mapImages.push(image);
      this.steams.push(image);
      this.anchorToCell(image, x, y);
    });
  }

  /** 맵 위의 옅은 안개 한 장(art/mist.ts, 사람과 물건보다 앞이고 밤 덮개보다 뒤)이나 숲의 그늘 한 장(art/shade.ts, 바닥 위이고 사람 아래). 그림은 지금 방향 것 하나만 둔다. */
  private showMist(data: HillMap) {
    const { hill, size } = this.world.map;
    if (!(data.mist || data.shade) || !hill) return;
    const paint = data.shade ? shadeArt : paintMist;
    const key = '__mist';
    const { left, top } = mistFrame(size);
    const image = this.add.image(left, top, '__DEFAULT').setOrigin(0, 0).setScale(MIST_SCALE).setDepth(data.shade ? DEPTH_SHADE : DEPTH_DAYLIGHT - 3);
    this.mapImages.push(image);
    const draw = () => {
      image.setTexture('__DEFAULT');
      if (this.textures.exists(key)) this.textures.remove(key);
      this.textures.addCanvas(key, paint(data, hill, size, viewTurn()))!.setFilter(Phaser.Textures.FilterMode.LINEAR);
      image.setTexture(key);
    };
    draw();
    this.viewRelayout.push(draw);
    if (data.shade) this.showBeams(data, data.shade, hill, size);
  }

  /** 달빛 줄기: 한 번 구운 그림 하나를 자리마다 땅에 깔고, 사람 앞에는 아주 옅게 한 번 더 둔다. 화면을 돌리면 자리만 옮긴다. */
  private showBeams(data: HillMap, { moon, beams }: HillShade, hill: Hill, size: number) {
    const key = '__beam';
    if (!this.textures.exists(key)) this.textures.addCanvas(key, beamArt(moon))!.setFilter(Phaser.Textures.FilterMode.LINEAR);
    const add = (depth: number, alpha: number) => beams.map(([x, y]) => {
      const image = this.add.image(0, 0, key).setOrigin(BEAM.x / BEAM.width, BEAM.y / BEAM.height).setDepth(depth).setAlpha(alpha);
      this.turnRigs.set(image, () => ({ kind: 'stand', obj: image, at: gridToWorld(x, y) }));
      return image;
    });
    const layers = [add(DEPTH_SHADE + 0.01, 1), add(DEPTH_DAYLIGHT - 2.9, BEAM_FRONT)];
    for (const images of layers) this.mapImages.push(...images);
    const place = () => {
      const spots = beamSpots(data, hill, size, viewTurn());
      for (const images of layers) images.forEach((image, i) => image.setPosition(spots[i].x, spots[i].y).setScale(spots[i].reach / BEAM.reach));
    };
    place();
    this.viewRelayout.push(place);
  }

  private showGale(data: HillMap) {
    const { hill, size } = this.world.map;
    if (!data.outland?.gale || !hill) return;
    this.gale.enter(data, hill, size, (image) => this.mapImages.push(image));
    this.viewRelayout.push(() => this.gale.relayout());
  }

  private showStarSea(data: HillMap) {
    const { hill } = this.world.map;
    if (!data.outland?.still || !hill) return;
    this.starSea.enter(data, hill, (image) => this.mapImages.push(image));
    this.viewRelayout.push(() => this.starSea.relayout());
    this.caveDrip.enter(data, hill, (image) => this.mapImages.push(image));
    this.castleAir.enter(data, (image, at) => {
      this.mapImages.push(image);
      if (image.depth < 0 || at) this.turnRigs.set(image, () => (at ? { kind: 'stand', obj: image, at: at() } : { kind: 'hide', obj: image }));
    });
    this.viewRelayout.push(() => this.castleAir.relayout());
    this.hellAir.enter(data, (image) => this.mapImages.push(image));
    this.viewRelayout.push(() => this.hellAir.relayout());
    this.ashAir.enter(data, hill, (image) => this.mapImages.push(image));
    this.viewRelayout.push(() => this.ashAir.relayout());
    this.denAir.enter(data, hill, (image) => this.mapImages.push(image));
    this.viewRelayout.push(() => this.denAir.relayout());
  }

  private showAbyssSea(data: HillMap) {
    const { hill } = this.world.map;
    if (!data.outland?.deep || !hill) return;
    this.abyssSea.enter(data, hill, (image) => this.mapImages.push(image));
    this.viewRelayout.push(() => this.abyssSea.relayout());
  }

  /** 솟는 바람 자리의 바닥 무늬(art/gust.ts): 바닥 위, 사람 아래에 깔고 화면을 돌리면 자리만 옮긴다. */
  private showGusts(data: HillMap) {
    const ends = (data.spots?.lift ?? []).flatMap(({ low, high }) => [low, high]);
    const { hill } = this.world.map;
    if (!ends.length || !hill) return;
    if (!this.textures.exists('__gust')) this.textures.addCanvas('__gust', gustArt());
    const images = ends.map(([x, y]) => {
      const image = this.add.image(0, 0, '__gust').setDepth(DEPTH_SHADE);
      this.turnRigs.set(image, () => ({ kind: 'stand', obj: image, at: gridToWorld(x + 1, y + 1) }));
      return image;
    });
    this.mapImages.push(...images);
    const place = () => images.forEach((image, i) => {
      const [x, y] = ends[i];
      const at = gridToWorld(x + 1, y + 1);
      image.setPosition(at.x, at.y - hill.lift(x, y));
    });
    place();
    this.viewRelayout.push(place);
  }

  /** 그늘이 있는 맵에서 서 있는 나무와 물건을 선 칸의 어둡기로 물들인다. 스스로 빛나는 것은 그대로 둔다. */
  private shadeStanding(image: Phaser.GameObjects.Image, name: string, x: number, y: number, w = 1, d = 1) {
    const { hill, size } = this.world.map;
    if (!hill || !isHillMap(this.mapId) || !hillMap(this.mapId).shade || name.startsWith('ruin/fo-glow') || name === 'work-campfire') return;
    image.setTint(shadeTint(hillMap(this.mapId), hill, size, x, y, w, d));
  }

  /** 3 × 3칸 분수 소품 위에 겹치는 움직이는 물줄기(art/spray.ts). 깊이는 소품의 가장 앞 칸 바로 위다. */
  private showFountains({ fountains = [] }: HillMap) {
    if (!fountains.length) return;
    for (let i = 0; i < SPRAY_FRAMES; i++) if (!this.textures.exists(`__spray${i}`)) this.textures.addCanvas(`__spray${i}`, sprayArt(i));
    for (const [x, y] of fountains) {
      const c = this.standPoint(x + 1, y + 1);
      const image = this.add.image(c.x, c.y, '__spray0').setOrigin(SPRAY_FOOT.x / SPRAY_W, SPRAY_FOOT.y / SPRAY_H);
      // anchorToCell은 가운데 칸의 깊이로 되돌리므로, 놓을 때마다 소품의 가장 앞 칸 위로 다시 올린다.
      const front = () => image.setDepth(Math.max(depthOf(x, y), depthOf(x + 2, y), depthOf(x, y + 2), depthOf(x + 2, y + 2)) + 0.5);
      this.mapImages.push(image);
      this.sprays.push(image);
      this.anchorToCell(image, x + 1, y + 1);
      front();
      this.viewRelayout.push(front);
    }
  }

  /** 강물의 윤슬: 물 칸 위에 반짝임 한 장씩. 장은 animatePortals가 돌리고 빛깔은 시간대를 따른다(tintGlints). */
  private showGlints({ glints = [] }: HillMap) {
    if (!glints.length) return;
    for (let i = 0; i < GLINT_FRAMES; i++) if (!this.textures.exists(`__glint${i}`)) this.textures.addCanvas(`__glint${i}`, glintArt(i));
    for (let i = 0; i < STEAM_FRAMES; i++) if (!this.textures.exists(`__steam${i}`)) this.textures.addCanvas(`__steam${i}`, steamArt(i));
    glints.forEach(([x, y], i) => {
      const c = this.standPoint(x, y);
      const image = this.add.image(c.x, c.y, `__glint${i % GLINT_FRAMES}`).setDepth(depthOf(x, y));
      this.mapImages.push(image);
      this.glints.push(image);
      this.anchorToCell(image, x, y);
    });
    this.tintGlints();
  }

  /** 놀이동산의 도는 그림들을 세운다. 그 맵에 처음 들어갈 때 만든다. */
  private showFair(rides: readonly HillRide[], crowd = true) {
    this.fair ??= new FairRides({
      guestAtlas: () => guestAtlas(this),
      art: propArt,
      scene: this,
      texture: (name) => this.spriteTexture(name),
      lift: (x, y) => this.world.groundLift(x, y),
      keep: (image) => this.mapImages.push(image),
      night: () => this.dayPhase === 'evening' || this.dayPhase === 'dawn',
      above: DEPTH_DAYLIGHT + 0.25,
      top: () => {
        if (this.transit.viewing) return;
        // 관람차 꼭대기: 도시 풍경을 잠깐 보여 주고 스스로 닫는다.
        const night = this.dayPhase === 'evening' || this.dayPhase === 'dawn';
        const views = ['s', 'w', 'n', 'e'].map((side) => `${import.meta.env.BASE_URL}sights/tw-${side}-${night ? 'night' : 'day'}.png`);
        const modal = openPictures(document.getElementById('hud')!, '관람차 꼭대기', views);
        this.time.delayedCall(FAIR_VIEW_MS, () => modal.close());
      },
      warmed: (r) => this.floorBaked(this.mapId, r),
    });
    this.fair.enter(rides, crowd);
    this.viewRelayout.push(() => this.fair?.relayout());
  }

  private showFairFun(id: MapId) {
    const hud = document.getElementById('hud')!;
    this.fairFun ??= new FairFun({
      scene: this,
      texture: (name) => this.spriteTexture(name),
      lift: (x, y) => this.world.groundLift(x, y),
      keep: (image) => this.mapImages.push(image),
      me: () => ({ tile: this.me.tile, sprite: this.me.sprite, facing: this.me.gridFacing, seated: this.seated !== null }),
      sit: (tile) => {
        this.walkTo(tile);
        this.seatGoal = tile;
      },
      above: DEPTH_DAYLIGHT + 0.25,
      picture: (title, url) => openPictures(hud, title, [url]),
      scope: () => {
        if (this.fairScope?.isOpen) return;
        const flat = () => {
          const night = this.dayPhase === 'evening' || this.dayPhase === 'dawn';
          openPictures(hud, '성의 탑', ['s', 'w', 'n', 'e'].map((side) => `${import.meta.env.BASE_URL}sights/tw-${side}-${night ? 'night' : 'day'}.png`));
        };
        if (!VIEW3D_ON) return flat();
        void import('../view3d/look').then(({ lookAround }) => {
          if (this.mapId !== id || this.fairScope?.isOpen) return;
          this.fairScope = lookAround('fair-scope', { cover: (on) => this.coverArts(on), seen: () => {}, closed: () => {}, flat });
        });
      },
    });
    this.fairFun.enter(id);
    this.viewRelayout.push(() => this.fairFun?.relayout());
  }
  private fairScope?: { readonly isOpen: boolean };

  /** 번화가의 시계 바늘과 등 줄을 세운다. 그 맵에 처음 들어갈 때 만든다. */
  private showDowntown(id: MapId) {
    this.downtown ??= new DownTown({
      scene: this,
      texture: (name) => this.spriteTexture(name),
      keep: (image) => this.mapImages.push(image),
      now: () => this.serverNow(),
      seen: this.rideHost.seen,
      people: () => [this.me, ...this.others.values()].filter((avatar) => !this.transit.locked || avatar !== this.me).map(({ tile }) => tile),
      glow: () => this.glows.glow,
      above: DEPTH_DAYLIGHT + 0.25,
      ding: (at) => sound.play('town_tram', { at }),
      toll: (at) => sound.play('town_bell', { at }),
      power: (of) => this.glows.setPowers(of),
    });
    if (id === 'citydown') sound.needTown();
    this.downtown.enter(id);
    this.viewRelayout.push(() => this.downtown?.relayout());
  }

  /** 학교에서 해 보는 것(game/schoolPlays.ts). 학교 맵에 처음 들어갈 때 받는다 */
  private async showSchool(id: MapId) {
    if (!this.school && id !== 'schoolyard' && !id.startsWith('school_')) return;
    if (!this.school) {
      const { SchoolPlays } = await import('./schoolPlays');
      this.school ??= new SchoolPlays({
        phase: () => this.dayPhase,
        snowman: (stage) => this.session.sendSnowman(stage),
        guestAtlas: () => guestAtlas(this),
        lift: (x, y) => this.world.groundLift(x, y),
        lunch: (food) => {
          // 배식대에서 가까운 식탁부터 빈 의자를 찾는다. 이동을 취소하면 식사도 취소한다.
          for (const x of [25, 21, 26, 20, 27, 19]) {
            const seat = { x, y: 24 };
            if (!this.freePropSeat(seat)) continue;
            this.walkTo(seat);
            this.seatGoal = { ...seat, lunch: food };
            return;
          }
          this.me.eat(food, eatSound);
        },
        scene: this,
        me: () => this.me,
        texture: (name) => this.spriteTexture(name),
        keep: (image) => this.mapImages.push(image as Phaser.GameObjects.Image),
        art: (x, y) => this.eventArt.get(x + ',' + y) ?? [],
        lie: (x, y) => void this.sitOn({ x, y }, 'lie'),
        say: this.tellMe,
        now: () => this.serverNow(),
        cover: (on) => this.cameras.main.setVisible(!on),
        above: DEPTH_DAYLIGHT + 0.25,
      });
      if (this.mapId !== id) return;
    }
    if (id === 'schoolyard') {
      await ensureSprites(['city/dt-pigeon-stand', 'city/dt-pigeon-fly', 'city/sg-crest', ...(SNOW ? ['xmas/snowman' as const] : [])]);
      if (this.mapId !== id) return;
    }
    const school = this.school;
    school.enter(id);
    for (const spot of school.spots(id)) this.plays.add(spot);
    this.viewRelayout.push(() => school.relayout());
  }

  /** 백화점과 옥상에서 움직이는 것(game/storeLife.ts). 그 방에 처음 들어갈 때 만든다. */
  private showStore(id: MapId) {
    const mine = () => {
      const { id: me, skin } = this.session.profile;
      return lookCache.known(me)?.look ?? presetLook(presetIndex(presetKey(me, skin)), lookBody());
    };
    let own: string | null = null;
    this.store ??= new StoreLife({
      scene: this,
      texture: (name) => this.spriteTexture(name),
      keep: (image) => this.mapImages.push(image),
      now: () => this.serverNow(),
      seen: this.rideHost.seen,
      guestAtlas: () => guestAtlas(this),
      night: () => this.dayPhase === 'evening' || this.dayPhase === 'dawn',
      phase: () => this.dayPhase,
      above: DEPTH_DAYLIGHT + 0.25,
      here: () => this.me.tile,
      face: (dx, dy) => {
        if (!this.me.moving) this.me.face(dx, dy);
      },
      eat: (food) => this.me.eat(food),
      looks: () => LOOK_PRESETS.length,
      wear: (preset) => {
        own ??= this.me.lookKey;
        if (preset === null) this.me.setLook(own, mine());
        else {
          const { bottom, bf, bb } = presetLook(preset, lookBody());
          this.me.setLook(`try-${preset}-${own}`, { ...mine(), bottom, bf, bb });
        }
        if (preset === null) own = null;
      },
    });
    this.store.enter(id);
    this.viewRelayout.push(() => this.store?.relayout());
  }

  /** 에스컬레이터의 디딤판을 밟았다: 저절로 실려 가고, 끝에 닿기 조금 전에 다음 층으로 넘어간다. */
  private rideEscalator(portal: Portal) {
    const ride = escalatorRide(this.mapId, portal);
    if (!ride) return false;
    this.stopWork();
    this.clearRoute();
    this.keys.releaseDirections();
    const from = this.mapId;
    this.me.face(Math.sign(ride.to.x - portal.x), 0);
    this.me.glideTo(ride.to, ride.ms, true, false, false, false, ride);
    sound.play('elevator');
    this.time.delayedCall(ride.ms * ride.leave, () => {
      if (this.mapId === from && !this.traveling) this.travel(portal.to as MapId, undefined, undefined, false);
    });
    return true;
  }

  /** 강변에서 스스로 움직이는 것들과 놀이의 그림(riverSide.ts). 방앗간 안의 톱니도 맡는다. */
  private showRiverside(id: MapId) {
    this.riverside ??= new RiverSide({
      scene: this,
      texture: (name) => this.spriteTexture(name),
      keep: (image) => this.mapImages.push(image),
      cover: (images) => this.covers.add(images),
      seen: this.rideHost.seen,
      lift: (x, y) => this.world.groundLift(x, y),
      water: (x, y) => this.waterUnder(x, y),
      here: () => this.me.tile,
      people: () => [this.me, ...this.others.values()].filter((avatar) => !this.transit.locked || avatar !== this.me).map(({ tile }) => tile),
      glow: () => this.glows.glow,
      above: DEPTH_DAYLIGHT + 0.25,
      power: (of) => this.glows.setPowers(of),
      song: (from) => sound.overlay(from ? RIVER_SONG : null, 1.5, 1, from),
      label: (text, x, y) => this.lanternName(text, x, y),
      ferry: () => {
        const ride = ridesOf('cityriver').find(({ paddle }) => paddle);
        return ride ? new RideView(this.rideHost, ride, []) : null;
      },
      sailing: () => this.transit.now?.id === 'river-boat' || (this.otherRides.size > 0 && this.otherRides.riding('river-boat')),
    });
    this.riverside.enter(id);
    this.viewRelayout.push(() => this.riverside?.relayout());
    if (id === 'cityriver') this.showRiverFire();
  }

  /** 야영장의 모닥불 */
  private showRiverFire() {
    const [gx, gy] = RIVER_FIRE;
    this.showCampFlame(FLAME2, gx, gy, 3);
    const flame = this.campFlame;
    if (!flame) return;
    const place = () => {
      const g = gridToWorld(gx, gy);
      flame.at = { x: g.x, y: g.y - 3 - this.world.groundLift(gx, gy) };
      flame.image.setPosition(flame.at.x, flame.at.y).setDepth(areaDepth(gx - 1, gy - 1, 2, 2) + 0.01);
    };
    place();
    this.viewRelayout.push(place);
    this.turnRigs.set(flame.image, () => ({ kind: 'stand', obj: flame.image, at: gridToWorld(gx, gy) }));
  }

  /** 가까운 등불을 띄운 사람의 이름 */
  private lanternName(text: string | null, x: number, y: number) {
    const tag = 'sign-river-lantern';
    let sign = this.signs.find((s) => s.tag === tag);
    if (!sign) {
      if (text === null) return;
      this.tags.add(tag, text, 'sign');
      sign = { tag, x, y };
      this.signs.push(sign);
    }
    if (text !== null && text !== this.lanternOwner) this.tags.setName(tag, text);
    this.lanternOwner = text ?? '';
    Object.assign(sign, { x: text === null ? -9999 : x, y: text === null ? -9999 : y });
  }

  private lanternOwner = '';
  private riverside: RiverSide | null = null;

  private tintGlints() {
    const tone = GLINT_TONES[this.dayPhase];
    this.glints.forEach((image, i) => {
      const mist = tone.mist && i % 4 === 0;
      image.setTint(tone.tint).setAlpha(mist ? 0.34 : tone.alpha).setOrigin(0.5, mist ? 0.8 : 0.5).setScale(mist ? 1.5 : 1);
    });
    this.glintFrame = -1;
  }

  private anchorToCell(image: Phaser.GameObjects.Image, x: number, y: number, also?: () => void) {
    const place = () => {
      also?.();
      const c = this.standPoint(x, y);
      image.setPosition(c.x, c.y).setDepth(depthOf(x, y));
    };
    if (viewTurn()) place();
    this.viewRelayout.push(place);
    this.viewCovers.push(image);
    if (!this.world.map.hill) return;
    this.turnRigs.set(image, () => ({ kind: 'stand', obj: image, at: tileCenter(x, y) }));
    this.blockChunks.add(image, x, y);
  }

  /**
   * 뒤 오른쪽 벽(월드 y0 변)에 단 이름표(간판·시세판, 2026-12-06 Q/E 1.5단계): 벽 밑선 위 칸 자리 (gx, gy)에서 lift만큼 위다.
   * 화면을 돌리면 자리를 다시 셈하고, 그 벽이 앞 변이 되면(회전 1·2) 벽 그림이 없으므로 이름표도 숨긴다.
   */
  private anchorWallTag(tag: string, gx: number, gy: number, lift: number) {
    const sign = this.signs.find((s) => s.tag === tag);
    if (!sign) return;
    const place = () => {
      const at = gridToWorld(gx, gy);
      sign.x = at.x;
      sign.y = at.y - lift;
      const out = viewDir(0, -1);
      this.tags.setHidden(tag, !(out.dx < 0 || out.dy < 0));
    };
    if (viewTurn()) place();
    this.viewRelayout.push(place);
    this.signBases.set(tag, () => gridToWorld(gx, gy));
  }

  /**
   * 빌라 방 현관문 그림을 지금 화면 회전에 맞춘다. 문이 있는 벽(월드 오른쪽 벽)이 회전 0에서는 오른쪽 뒤 벽, 회전 3에서는 왼쪽 뒤 벽이라 좌우로 뒤집어 같은 셈으로 붙인다.
   * 회전 1·2에서는 그 벽이 앞 변이라 문 그림을 숨기고, 바닥 그림의 앞 턱에 문틀 조각이 칠해져 있다(interior.ts paintInterior). 여닫기와 소리는 그대로다.
   */
  private placeVillaDoor() {
    const image = this.villaDoorImage;
    if (!image || !isVillaRoom(this.mapId)) return;
    this.placeBackDoor(image, VILLA_ROOM_DOOR, VILLA_ROOM);
  }

  /**
   * 뒤 오른쪽 벽(월드 y0 변) 칸 door.x에 붙인 걸어 지나가는 문 그림(30px 폭, 벽 모서리에서 u px, 높이 top px)을 지금 화면 회전에 맞춘다.
   * 빌라 방 현관문(1단계)과 4층 발코니 문(2026-12-06 1.5단계)이 같이 쓴다. 회전 0이면 예전 자리 그대로다.
   */
  private placeBackDoor(image: Phaser.GameObjects.Image, door: { x: readonly number[]; u: number; top: number }, area: Area) {
    const cells = door.x.map((x): WallCell => ({ x, y: area[1] - 1, side: 'right' }));
    const side = viewSide(cells[0]);
    if (!side) {
      image.setVisible(false);
      return;
    }
    const size = this.world.map.size;
    const view = interiorView(area, viewTurn(), size).view;
    const corner = projectView(view[0], view[1]);
    // 문 그림 왼쪽(벽 모서리 쪽) 끝이 벽을 따라 잰 자리: 회전 0이면 door.u
    const along = Math.min(...cells.map(wallAlong)) - (side === 'right' ? view[0] : view[1]);
    const u = along * 16 + door.u - (door.x[0] - area[0]) * 16;
    const y = corner.y + Math.floor(u / 2) - door.top;
    if (side === 'right') image.setVisible(true).setFlipX(false).setPosition(corner.x + u, y);
    else image.setVisible(true).setFlipX(true).setPosition(corner.x - u - WALK_DOOR_SIZE.w, y);
  }

  /**
   * 빌라 방에 들어오면 아직 굽지 않은 다른 세 방향 바닥·벽 그림을 쉬는 프레임에 한 장씩 굽는다(0.15초 간격, 제가 정한 것).
   * 그래서 Q/E를 누른 프레임에는 그림을 바꿔 끼우기만 한다. 열 방이 같은 그림을 같이 써서 다 해도 네 장이다.
   */
  private prebakeVillaRoom(id: TowerId) {
    const size = this.world.map.size;
    const bake = (r: number) => {
      if (this.mapId !== id) return;
      const key = villaRoomKey(r);
      if (this.textures.exists(key)) return;
      const t0 = performance.now();
      this.textures.addCanvas(key, paintInterior(id, r, size));
      if (import.meta.env.DEV) console.info(`[turn] bake r=${r} ${(performance.now() - t0).toFixed(1)}ms`);
    };
    [1, 2, 3].forEach((k, i) => this.time.delayedCall(150 * (i + 1), () => bake((viewTurn() + k) % 4)));
    // 다른 방향의 벽 가랜드 그림과 그림 묶음 셰이더도 쉬는 프레임에 미리 만든다(도는 애니메이션 중간에 멈추지 않게).
    this.floorBaker.addTask(this.xmasDecor.warmTurns());
    this.floorBaker.addTask(this.turnMotion.warmShaders());
  }

  /**
   * Q·E(2026-12-05): 돌릴 수 있는 맵(빌라 방, 건물 안 층, 엘리베이터, 빌라 로비, 작업장, 농장)이면 화면을 90도 돌린다. 다른 맵이나 맵을 옮기는 중에는 아무것도 하지 않는다.
   * 2026-12-06 회전 2단계: 0.25초 동안 실제로 도는 모습을 보인다(turnMotion.ts). 걷는 중이면 그 걸음이 끝난 뒤, 도는 중이면 다 돈 뒤에
   * 마지막으로 누른 것 하나만 한다(키를 누르고 있어 반복되는 것은 keys.ts가 버림).
   */
  turnView(step: 1 | -1) {
    if (!this.world || !canTurn(this.mapId) || this.traveling) return;
    this.turnWanted = step;
    if (!this.turnMotion.busy && !this.turnPending && !this.me.moving) this.runTurn();
  }

  /** 도는 중이거나, 돌리기를 눌렀는데 걸음이나 그 방향 그림을 기다리는 중(휴대폰 돌리기 단추) */
  get turning() {
    return this.turnMotion.busy || this.turnPending !== null || this.turnWanted !== 0;
  }

  /** 맵에 들어갈 때 돌릴 수 있는 맵인지 알린다(휴대폰 돌리기 단추). */
  onTurnable: ((on: boolean) => void) | null = null;

  private runTurn() {
    const step = this.turnWanted;
    this.turnWanted = 0;
    if (!step || !canTurn(this.mapId) || this.traveling) return;
    const r = (viewTurn() + step + 4) % 4;
    const id = this.mapId;
    // 건물 안 층(2026-12-06 1.5단계): 그 방향 층 그림이 아직 없으면 맨 앞으로 굽게 하고, 다 구워지면 돈다(floorBaked).
    // 작업장(2026-12-06 Q/E 2부)도 그 방향 바닥 그림을 같은 줄에서 굽는다.
    if (turnMap(id) && !this.turnFloorsReady(id, viewTurn(), r)) {
      this.turnPending = { r, step };
      return;
    }
    // 빌라 방: 들어오자마자 눌러 그 방향 그림이 아직 없으면 도는 중간에 멈추지 않게 지금 굽는다.
    if (isVillaRoom(id) && this.interiorFloor && !this.textures.exists(villaRoomKey(r))) {
      this.textures.addCanvas(villaRoomKey(r), paintInterior(id as TowerId, r, this.world.map.size));
    }
    this.startTurn(r, step);
  }

  /**
   * 층 그림 하나를 다 구웠을 때(FloorBaker): 기다리던 회전이 쓸 그림이 다 있으면 지금 돌기 시작한다.
   * 낚시터 배경 B: 돌린 채 있던 방향의 바닥(배경 그림이 비침)을 다 구웠으면 칠한 바닥과 바꿔 낀다.
   */
  private floorBaked(id: MapId, r: number) {
    if (id !== this.mapId || this.traveling) return;
    // 시작마을: 굽는 사이에 지운 바닥 칸을 다 구운 그림에 고친다(2026-12-13).
    if (id === DEFAULT_MAP) this.syncFieldBare(r);
    if (r === viewTurn() && !this.turnMotion.busy && this.outland.has(id) && this.outland.ready(id, r) && this.outland.showing !== this.outland.key(id, r)) this.outland.show(id, r, true);
    const pending = this.turnPending;
    if (pending) {
      if (!this.turnFloorsReady(id, viewTurn(), pending.r)) return;
      this.turnPending = null;
      this.startTurn(pending.r, pending.step);
      return;
    }
    const key = backdropTurnKey(id, r);
    if (r && r === viewTurn() && hasBackdropFloor(id) && !this.turnMotion.busy && this.ground.texture.key !== key && this.textures.exists(key)) this.applyWorkGround(r);
    // 시작마을: 들어올 때 없던 이 방향 바닥을 다 읽었으면 바꿔 낀다.
    if (id === DEFAULT_MAP && r === viewTurn() && !this.turnMotion.busy && this.ground.texture.key !== this.fieldTextureKey(r)) this.applyField(r);
  }

  /**
   * 회전 from → to에 쓸 바닥 그림이 다 있으면 true. 없으면 맨 앞으로 굽게 한다.
   * 낚시터 배경 B는 도는 동안 배경 그림은 그대로 두고 바닥만 돌리므로, 지금 방향도 배경이 비치지 않는 바닥이 있어야 한다(회전 0이면 불투명 사본).
   */
  private turnFloorsReady(id: MapId, from: number, to: number) {
    // 시작마을: 그 방향 건물 그림도 받아 둔 뒤 돈다(villageArtsReady). 바닥과 같이 받기 시작한다.
    const arts = id !== DEFAULT_MAP || this.villageArtsReady(to);
    const props = this.turnPropsReady(to);
    const { midPoint } = this.cameras.main;
    const rides = this.fair?.warm(to, this.world.map.size, worldToGrid(midPoint.x, midPoint.y + (Avatar.onHills ? this.me.anchor.y - this.me.focus.y : 0))) ?? true;
    const ready = this.turnFloorReady(id, to, true) && arts && props && rides;
    if (!this.backdropTurnOn(id)) return ready;
    return this.turnFloorReady(id, from, true) && ready;
  }

  /**
   * 도는 애니메이션을 시작한다. 축은 누른 순간 화면 가운데의 땅 점이다(카메라가 맵 가장자리에서 멈춰 내가 가운데가 아니어도 화면 가운데).
   * 도는 동안 카메라는 그 점을 따라가고 맵 범위로 막지 않는다. 그래서 그 점이 도는 동안에도, 다 돈 뒤에도 화면 가운데에 그대로 있다.
   */
  private startTurn(r: number, step: 1 | -1) {
    this.endGlance();
    const cam = this.cameras.main;
    const mid = { x: cam.midPoint.x, y: cam.midPoint.y };
    // 언덕 맵: 카메라는 내 땅 높이만큼 위를 보므로, 축은 화면 가운데에 보이는 그 높이의 땅 점이다. 평평한 맵은 0이다.
    this.turnLift = Avatar.onHills ? this.me.anchor.y - this.me.focus.y : 0;
    const g = worldToGrid(mid.x, mid.y + this.turnLift);
    this.turnGround = g;
    this.turnTo = r;
    this.turnFocus.x = mid.x;
    this.turnFocus.y = mid.y;
    this.turnHold = null;
    cam.startFollow(this.turnFocus, true);
    cam.useBounds = false;
    this.blockChunks.hold(true);
    this.glows.skipFixed(true);
    // 낚시터 배경 B: 도는 동안 바닥은 배경이 비치지 않는 한 장으로 돌린다(회전 0이면 -bd 대신 보이는 것이 같은 불투명 사본). 배경 그림은 돌지 않는다(collectTurn).
    if (this.backdropTurnOn(this.mapId)) {
      const key = backdropTurnKey(this.mapId, viewTurn());
      if (this.ground.texture.key !== key && this.textures.exists(key)) {
        this.placeGround(key);
        this.workBackdrop.setShown(true);
      }
    }
    this.turnMotion.start({ x: mid.x, y: mid.y + this.turnLift }, step, TURN_MS);
  }

  /** 반쯤 돌았을 때(turnMotion): 실제 새 배치로 바꾸고, 누른 땅 점의 새 자리를 축과 카메라 가운데로 돌려준다. */
  private swapTurn(): Point {
    saveTurn(this.mapId, this.turnTo);
    this.applyTurn(this.turnTo);
    const at = gridToWorld(this.turnGround.gx, this.turnGround.gy);
    this.turnFocus.x = at.x;
    this.turnFocus.y = at.y - this.turnLift;
    // 카메라를 이 프레임 그리기 전에 새 축 자리로 옮기고, 화면 크기만 덮는 밤 덮개(등 빛 구멍 그림)도 새 화면 범위로 다시 놓는다.
    // 그러지 않으면 바꾸는 프레임 하나만 덮개가 옛 화면 자리에 남아 시간대 색이 빠진다(2026-12-06 작업장에서 찾음).
    this.cameras.main.preRender();
    this.fair?.update(this.serverNow());
    this.updateTorches(this.time.now);
    return at;
  }

  /** 다 돌았을 때: 카메라는 축 자리에 그대로 둔다(easeTurnCamera). 도는 동안 또 눌렀으면 이어서 돈다. */
  private endTurn() {
    this.blockChunks.hold(false);
    // 도는 동안 내려 둔 먼 건물의 창 불빛을 새 방향 자리에 다시 놓는다.
    this.outland.showLit();
    if (threeSided(this.mapId)) this.warmSides(this.mapId, viewTurn());
    // 낚시터: 회전 0으로 돌아왔으면 불투명 사본을 배경 그림이 비치는 -bd 바닥으로 바꿔 끼고(보이는 것은 같음), 도는 사이 다 구운 배경 B 바닥이 있으면 그것으로 바꾼다.
    if (hasBackdropFloor(this.mapId)) this.applyWorkGround(viewTurn());
    this.turnHold = { x: this.me.focus.x, y: this.me.focus.y, moved: false };
    if (isBetweenMap(this.mapId)) {
      this.releaseTurnCamera();
      this.road?.centerVisit();
    }
    if (this.turnWanted && !this.me.moving) this.runTurn();
  }

  /**
   * 다 돈 뒤 카메라: 축 자리를 화면 가운데에 그대로 둔다. 내가 움직이기 시작하면 원래 따라가는 자리(나, 맵 가장자리에서는 범위 안)로
   * 부드럽게 옮긴 뒤 예전처럼 나를 따라간다. 축이 원래 그 자리였으면(보통) 바로 예전처럼 따라간다.
   */
  private easeTurnCamera(delta: number) {
    if (this.glance && this.me.moving) this.endGlance();
    const hold = this.turnHold;
    if (!hold || this.turnMotion.busy) return;
    const cam = this.cameras.main;
    const hw = cam.width / 2;
    const hh = cam.height / 2;
    const goal = { x: cam.clampX(this.me.focus.x - hw) + hw, y: cam.clampY(this.me.focus.y - hh) + hh };
    const far = Math.hypot(goal.x - this.turnFocus.x, goal.y - this.turnFocus.y);
    if (!hold.moved) hold.moved = this.me.moving || this.me.focus.x !== hold.x || this.me.focus.y !== hold.y;
    // 붙잡은 자리가 맵 범위 밖으로 나가 있으면 기다리지 않고 바로 옮긴다: 그대로 두면 배경 그림 끝 밖이 보인다(2026-12-07 사용자 "배경이 노트북이나 보면 잘리거나").
    const inside = Math.abs(cam.clampX(this.turnFocus.x - hw) + hw - this.turnFocus.x) < 0.5 && Math.abs(cam.clampY(this.turnFocus.y - hh) + hh - this.turnFocus.y) < 0.5;
    if (far > 0.5 && !hold.moved && inside) return;
    if (far > 0.5) {
      const k = 1 - Math.exp(-delta / TURN_CAMERA_EASE_MS);
      this.turnFocus.x += (goal.x - this.turnFocus.x) * k;
      this.turnFocus.y += (goal.y - this.turnFocus.y) * k;
      return;
    }
    this.releaseTurnCamera();
  }

  /** 카메라를 예전처럼 나를 따라가고 맵 범위 안에 두게 되돌린다(다 돈 뒤 옮겨 갔을 때, 맵을 떠날 때). */
  private releaseTurnCamera() {
    this.turnHold = null;
    const cam = this.cameras.main;
    cam.useBounds = true;
    cam.startFollow(this.me.focus, true);
  }

  /**
   * 화면 회전 애니메이션에서 이번 배치의 그림마다 움직이는 법(turnMotion.ts Mover). 시작할 때와 반쯤 바꾼 뒤 한 번씩 부른다.
   * - 층 바닥·벽 그림은 조각(바닥 마름모, 뒤 두 벽, 앞 두 턱)마다 비튼다. 벽지·벽걸이·뒤 벽 문·벽 장식(깊이 0.5~0.58)은 그 뒤 벽 밑선으로 비튼다.
   * - 바닥 타일 층, 깔개, 빛 웅덩이처럼 바닥에 깐 것(깊이 0.58~100)은 바닥과 같이 비튼다.
   * - 선 것(깊이 100 이상)은 땅 점만 옮긴다. 사람·펫은 발밑(앉았으면 앉은 가구 가운데), 블록은 차지한 칸 가운데,
   *   소품 띠는 소품 가운데(showTurnProp), 그 밖은 원점이 발밑이면 그 자리, 아니면 그림 가운데 세로줄과 깊이로 잰 땅 줄이다.
   * - 범위·길·마우스 표시(Graphics)는 숨긴다. 맵 밖 땅 그림과 화면 덮개(낮·밤)는 그대로 둔다.
   */
  private collectTurn(): Mover[] {
    const movers: Mover[] = [];
    const seen = new Set<Phaser.GameObjects.GameObject>();
    const stand = (obj: TurnThing | null | undefined, at: Point | (() => Point)) => {
      if (!obj || seen.has(obj)) return;
      seen.add(obj);
      movers.push({ kind: 'stand', obj, at });
    };
    for (const view of [this.transit.view, ...[...this.others.keys()].map((id) => this.otherRides.of(id))]) {
      if (view) for (const part of view.parts) stand(part, () => ({ x: view.car.x, y: view.car.y }));
    }
    for (const avatar of [this.me, ...this.others.values(), ...[...this.mates.all.values()].map((mate) => mate.avatar)]) {
      const foot = () => this.turnFootOf(avatar);
      for (const part of avatar.turnParts()) stand(part as TurnThing, foot);
      const pet = avatar.pet;
      if (pet) for (const part of pet.turnParts()) stand(part, () => pet.anchor);
    }
    /** 언덕 위에 깐 타일의 땅 높이 */
    const lifts = new Map<Phaser.GameObjects.Image, number>();
    for (const [key, image] of this.blockImages) {
      if (image.depth < 100 && !this.world.map.hill) continue;
      const [x, y, z] = key.split(',').map(Number);
      const id = this.world.blockAtLevel(x, y, z);
      if (!id) continue;
      const lift = this.world.groundLift(x, y);
      if (image.depth < 100) {
        if (lift) lifts.set(image, lift);
        continue;
      }
      // 절벽 그림 위에 깐 바닥 타일·깔개(depthFor)는 땅과 같이 비튼다.
      if (this.isFlatLaid(id)) {
        seen.add(image);
        movers.push({ kind: 'flat', obj: image, lift, at: tileCenter(x, y) });
        continue;
      }
      const { x0, y0, a, b } = footprintOf(id, x, y);
      const at = gridToWorld(x0 + a / 2, y0 + b / 2);
      stand(image, at);
      stand(this.blockExtras.get(key), at);
    }
    for (const [obj, rig] of this.turnRigs) {
      if (seen.has(obj) || !obj.scene) continue;
      const mover = rig();
      if (!mover) continue;
      seen.add(obj);
      movers.push(mover);
    }
    const floor = this.interiorFloor;
    let walls: (readonly [Point, Point])[] = [];
    if (floor?.scene) {
      const pieces = interiorPieces(this.mapId as TowerId, viewTurn(), this.world.map.size);
      seen.add(floor);
      movers.push({ kind: 'pieces', obj: floor, pieces });
      const at = (p: Point) => ({ x: floor.x + p.x, y: floor.y + p.y });
      walls = [pieces[1].rig, pieces[2].rig].map((rig) => (rig === 'flat' ? null : ([at(rig[0]), at(rig[1])] as const))).filter((line) => line !== null);
    }
    // 작업장(2026-12-06 Q/E 2부): 바닥 그림은 윗면 마름모와 앞 두 옆면으로 나눠 비튼다. 배경 그림 그림체 바닥(배율이 있음)과 배경 그림은 통째로 비튼다.
    // 길가 등 빛무리는 밤 덮개 위 깊이라 아래에서 빠지므로 여기서 등 자리로 옮긴다.
    if (TURN_WORKS.has(this.mapId) || this.mapId === DEFAULT_MAP) {
      const ground = this.ground;
      seen.add(ground);
      if (this.groundOffsets.has(ground.texture.key)) movers.push({ kind: 'flat', obj: ground });
      else movers.push({ kind: 'pieces', obj: ground, pieces: groundPieces(this.world.map.size, worldRect(this.world.map.size).left) });
      if (this.outland.turning) {
        seen.add(this.outland.turning);
        this.outland.hideLit();
        movers.push({ kind: 'flat', obj: this.outland.turning });
      }
      for (const obj of this.hills.rugPieces()) movers.push({ kind: 'hide', obj: obj as unknown as TurnThing });
      for (const mover of this.hills.turnMovers(ground, worldRect(this.world.map.size).left)) {
        movers.push(mover);
        seen.add(mover.obj);
      }
      // 낚시터 배경 B(2026-12-06): 배경 그림은 돌리지 않고 맵 가운데 땅 점을 따라 옮기기만 한다(그 점은 어느 방향에서나 같은 월드 자리라 바꾸는 순간 튀지 않음).
      // 배경 B 바닥이 아니면 예전처럼 바닥과 함께 비튼다.
      const n = this.world.map.size;
      // 시작마을 배경(2026-12-06 3단계)은 어느 방향에서나 같은 그림이라 늘 돌리지 않는다.
      const still = this.workBackdrop.turnFree(this.mapId) || (hasBackdropFloor(this.mapId) && [0, 1, 2, 3].some((k) => backdropTurnKey(this.mapId, k) === ground.texture.key));
      const mid = gridToWorld(n / 2, n / 2);
      for (const image of this.workBackdrop.allImages) {
        if (!image.visible) continue;
        if (still) stand(image as TurnThing, mid);
        else movers.push({ kind: 'flat', obj: image });
      }
      for (const { image, at } of this.glows.turnParts()) stand(image as TurnThing, at);
    }
    // 광산(game/mine.ts): 바닥은 통째로 비틀고, 어둠 덮개 위의 빛은 그 땅 점을 따라간다.
    if (this.mapId === 'mine') {
      seen.add(this.ground);
      movers.push({ kind: 'flat', obj: this.ground });
      for (const image of this.mine.turnLights()) stand(image as TurnThing, { x: image.x, y: image.y });
    }
    for (const obj of this.children.list) {
      // 도는 엔진이 대신 그리려고 만든 메시(다음 회전에 다시 쓰려고 숨겨 둔 것 포함)는 움직일 그림이 아니다.
      if (seen.has(obj) || obj === this.ground || obj instanceof Phaser.GameObjects.Mesh2D) continue;
      if (obj instanceof Phaser.GameObjects.Graphics) {
        if (obj.depth < DEPTH_DAYLIGHT) movers.push({ kind: 'hide', obj });
        continue;
      }
      if (obj instanceof Phaser.GameObjects.Layer) {
        for (const child of obj.getChildren()) if (child instanceof Phaser.GameObjects.Image) movers.push({ kind: 'flat', obj: child, layer: obj, lift: lifts.get(child) });
        continue;
      }
      const thing = obj as TurnThing;
      const depth = thing.depth;
      if (typeof depth !== 'number' || depth >= DEPTH_DAYLIGHT || depth <= DEPTH_INTERIOR) continue;
      if (depth >= 100) {
        if (typeof thing.x === 'number') stand(thing, () => this.turnFootGuess(thing));
        continue;
      }
      if (!(obj instanceof Phaser.GameObjects.Image)) continue;
      if (walls.length === 2 && depth < DEPTH_FLOOR_TILE) {
        const middle = obj.getCenter();
        movers.push({ kind: 'wall', obj, line: middle.x < walls[0][1].x ? walls[0] : walls[1] });
      } else movers.push({ kind: 'flat', obj, lift: lifts.get(obj) });
    }
    return movers;
  }

  /** 사람이 서 있는 땅 점: 보통 발밑, 가구에 앉았거나 누웠으면 그 가구 그림과 같이 움직이게 가구가 차지한 칸 가운데 */
  private turnFootOf(avatar: Avatar): Point {
    const ride = this.rideViewOf(avatar);
    if (ride) return { x: ride.car.x, y: ride.car.y };
    if (!avatar.postureKind) return avatar.anchor;
    const { x, y } = avatar.tile;
    const covered = this.world.ownerOf(x, y);
    const owner = covered && this.world.isFlatStack(x, y) ? covered : { x, y, z: this.world.heightAt(x, y) - 1 };
    const id = this.world.blockAtLevel(owner.x, owner.y, owner.z);
    if (!id) return avatar.anchor;
    const { x0, y0, a, b } = footprintOf(id, owner.x, owner.y);
    return gridToWorld(x0 + a / 2, y0 + b / 2);
  }

  /** 따로 정하지 않은 선 그림의 땅 점: 원점이 발밑이면 그 자리, 아니면 그림 가운데 세로줄과 깊이(100 + 보기 칸 x + y의 10배)로 잰 칸 가운데 줄 */
  private turnFootGuess(obj: TurnThing): Point {
    const image = obj as Partial<Phaser.GameObjects.Image> & TurnThing;
    if (!this.world.map.hill && typeof image.originY === 'number' && image.originY >= 0.9) return { x: obj.x, y: obj.y };
    const w = image.displayWidth ?? 0;
    const x = obj.x + (0.5 - (image.originX ?? 0.5)) * w;
    return { x, y: ORIGIN_Y + ((obj.depth - 100) / 10 + 1) * (TILE_H / 2) };
  }

  /** 도는 동안 그림 밖 DOM 이름표(사람·포탈·NPC·벽 간판)를 이번 프레임에 그려지는 자리에 둔다. 카메라 가운데는 축이다. */
  private placeTurnTags() {
    const cam = this.cameras.main;
    const view = { x: this.turnFocus.x - cam.width / 2 / cam.zoom, y: this.turnFocus.y - cam.height / 2 / cam.zoom };
    const moved: { sign: Sign; x: number; y: number }[] = [];
    for (const sign of this.signs) {
      const base = this.signBases.get(sign.tag)?.();
      if (!base) continue;
      const to = this.turnMotion.move(base);
      moved.push({ sign, x: sign.x, y: sign.y });
      sign.x += to.x - base.x;
      sign.y += to.y - base.y;
    }
    this.placeNameTags(view);
    for (const { sign, x, y } of moved) {
      sign.x = x;
      sign.y = y;
    }
  }

  /**
   * 시작마을 방향 r의 건물 그림 열 장과 크리스마스 겹침·밤 빛(접속 때는 회전 0과 기억한 방향만 받음, sprites.ts villageViewFiles)이 다 있으면 true.
   * 없으면 받기 시작하고 false다. 다 받으면 그 방향 띠 프레임·눈 사본·알파를 쉬는 프레임에 미리 만든 뒤 기다리던 회전을 잇고(floorBaked),
   * 처음 받은 방향이면 남은 방향도 이어서 받아 둔다(2026-12-07 시작마을 후속, 제가 정한 것). 받지 못하면 있는 그림을 뒤집어 쓰며 돈다(propArt).
   * 미리 만들기가 끝날 때까지 false다(바닥 그림이 늦게 와도 반쯤 만든 채 돌지 않게).
   */
  private villageArtsReady(r: number) {
    const state = this.villageArts.get(r);
    if (state) return state === 'ready';
    const missing = villageViewFiles(r).filter((name) => !hasSprite(name));
    if (!missing.length) return true;
    this.villageArts.set(r, 'busy');
    void Promise.all(missing.map((name) => loadSpriteLater(name)))
      .then(
        () => true,
        () => false,
      )
      .then((loaded) => {
        if (this.villageArts.get(r) !== 'busy') return;
        if (this.mapId !== DEFAULT_MAP || this.traveling) {
          this.villageArts.delete(r);
          return;
        }
        this.floorBaker.addTask(this.warmVillageView(r));
        if (loaded) for (let k = 1; k < 4; k++) this.villageArtsReady(k);
      });
    return false;
  }

  /** 받은 방향 r의 띠 프레임·눈 사본·알파와 처마 전구 밤 빛 텍스처를 쉬는 프레임에 만들고, 기다리던 회전을 잇는다. */
  private *warmVillageView(r: number): Generator<void, void, void> {
    yield* this.warmTurnProps(DEFAULT_MAP, r);
    for (const name of villageViewFiles(r)) {
      if (this.mapId !== DEFAULT_MAP) return;
      if (!name.endsWith('-glow') || !hasSprite(name)) continue;
      this.spriteTexture(name);
      yield;
    }
    if (this.mapId !== DEFAULT_MAP) return;
    this.villageArts.set(r, 'ready');
    this.floorBaked(DEFAULT_MAP, r);
  }

  /**
   * 그 방향 바닥(층) 그림이 있으면 true. 없으면 굽기 줄에 넣고(urgent면 맨 앞) false(FloorBaker.want).
   * 배경 그림 위 바닥(낚시터)의 회전 0은 다시 구운 바닥(-bd)이 있으면 그것을 쓴다.
   */
  private turnFloorReady(id: MapId, r: number, urgent = false) {
    if (r === 0 && hasBackdropFloor(id) && !this.backdropTurnOn(id) && this.textures.exists(`ground-${id}-bd`)) return true;
    if (id === DEFAULT_MAP && !this.textures.exists(this.fieldTextureKey(r))) this.trimFields(this.ground.texture.key, '');
    const outland = this.wantOutland(id, r, urgent);
    return this.floorBaker.want(id, r, this.world.map.size, urgent) && outland;
  }

  /** 맵 바깥 땅의 그 방향 그림이 있으면(바깥 땅이 없는 맵도) true. 없으면 굽기 줄에 넣고 false */
  private wantOutland(id: MapId, r: number, urgent = false) {
    return this.outland.want(this.floorBaker, id, r, SNOW_MAPS.has(id), urgent);
  }

  /** 바깥 땅을 깐다. 처음 접속한 맵처럼 아직 못 구웠으면 안개색 바탕만 두고 나눠 굽는다. 다 구워지면 floorBaked가 깐다. */
  private enterOutland(id: MapId) {
    const r = viewTurn();
    this.wantOutland(id, r, true);
    this.outland.show(id, r);
  }

  /** 네 방향을 다 두지 않는 맵(outlandLayer.ts threeSided): 서 있는 동안 양옆 방향만 미리 굽는다(누르고 1~2초 기다리지 않게). */
  private warmSides(id: MapId, r: number) {
    this.floorBaker.forget(floorKey(id, (r + 2) % 4));
    this.floorBaker.forget(this.outland.key(id, (r + 2) % 4));
    for (const k of [1, 3]) this.turnFloorReady(id, (r + k) % 4);
  }

  /**
   * 돌릴 수 있는 건물 안 층에 들어왔을 때(2026-12-06 1.5단계): 작은 층은 나머지 세 방향 그림을 쉬는 프레임에 나눠 굽는다(E 쪽, Q 쪽, 뒤 차례, 제가 정한 것).
   * 7·8층은 누를 때만 굽는다. 돌린 채 들어왔으면 포탈·문·NPC를 덮는 소품을 반투명하게 둔다.
   */
  private enterTurnMap(id: MapId) {
    const r = viewTurn();
    // 낚시터도 7·8층처럼 누를 때만 굽는다(배경 B 바닥 한 장이 4K 그림에서 약 18MB, PM 결정: 지금 방향과 바로 전 방향 두 장).
    if (threeSided(id)) this.warmSides(id, r);
    else if (id !== DEFAULT_MAP && !BIG_FLOORS.has(id) && !hasBackdropFloor(id)) for (const k of [1, 3, 2]) this.turnFloorReady(id, (r + k) % 4);
    if (r || this.portalSprites.some(({ exit }) => !exit)) this.keepViewClear();
    // 다른 방향의 벽 가랜드 그림과 소품 띠(프레임, 덮는지 볼 알파 값)도 쉬는 프레임에 미리 만든다(도는 애니메이션 중간에 멈추지 않게).
    this.floorBaker.addTask(this.xmasDecor.warmTurns());
    this.floorBaker.addTask(this.turnMotion.warmShaders());
    this.propsWarm.clear();
    if (id === DEFAULT_MAP) this.floorBaker.addTask(this.warmTurnProps(id));
    else {
      for (const k of [1, 3, 2]) {
        const task = this.warmPropsFor(id, (r + k) % 4);
        this.propsWarm.set((r + k) % 4, task);
        this.floorBaker.addTask(task);
      }
    }
    // 도는 동안 벽처럼 비틀 그림(칸막이 줄 등)마다 메시가 하나씩 든다. 그만큼(+ 바닥·벽 장식 몫 32)을 쉬는 프레임에 미리 만들어 둔다.
    const walls = [...this.turnRigs.values()].reduce((n, rig) => n + (rig()?.kind === 'wall' ? 1 : 0), 0);
    const floor = this.interiorFloor ?? (TURN_WORKS.has(id) || id === DEFAULT_MAP ? this.ground : null);
    if (floor) this.floorBaker.addTask(this.turnMotion.prewarm(walls + 32 + this.hills.count, floor.texture));
    // 돌릴 때 덮는지 볼 그림(포탈 장마다, NPC, 문)의 알파를 쉬는 프레임에 읽어 둔다(처음 돌릴 때 한 번에 읽으면 20ms 넘게 멈춤, 제가 정한 것).
    const portals = this.portalSprites.flatMap(({ portal }) => (portal.light ? [] : [portal]));
    const guarded = [...this.npcs.all.map(({ image }) => image), ...this.walkDoors.flatMap((door) => door.images), ...this.spotImages.values()];
    this.floorBaker.addTask(
      function* (this: GameScene) {
        for (const image of guarded) {
          alphaMask(image.frame);
          yield;
        }
        for (const portal of portals) {
          for (let f = 0; f < PORTAL_FRAMES; f++) {
            if (this.mapId !== id) return;
            alphaMask(this.textures.getFrame(this.portalTexture(portal, f)));
            yield;
          }
        }
      }.call(this),
    );
  }

  /** 방향 r의 소품 띠 그림을 다 만들면 기다리던 회전을 잇는다. */
  private *warmPropsFor(id: MapId, r: number): Generator<void, void, void> {
    yield* this.warmTurnProps(id, r);
    if (this.mapId !== id) return;
    this.propsWarm.delete(r);
    this.floorBaked(id, r);
  }

  /** 방향 r의 소품 띠 그림을 다 만들었으면 true. 아직이면 맨 앞으로 옮기고 false(걷는 동안은 만들지 않아 돌리기를 누를 때 남아 있을 수 있다) */
  private turnPropsReady(r: number) {
    const task = this.propsWarm.get(r);
    if (task) this.floorBaker.hurryTask(task);
    return !task;
  }

  /**
   * 다른 세 방향에서 쓸 소품 띠 그림 프레임을 만들고 알파 값을 읽어 둔다(소품 하나씩, 쉬는 프레임에 FloorBaker가 나눠 부름).
   * 처음 도는 애니메이션 반쯤에 keepViewClear가 새 띠의 알파 값을 한꺼번에 읽느라 7층에서 13ms 멈추던 것을 없앤다(2026-12-06, 제가 정한 것).
   * 그 방향의 띠를 셈하는 동안만 보기 회전을 잠깐 바꾸고 바로 되돌린다(같은 프레임 안이라 그리기에 영향 없음).
   */
  /** only가 있으면 그 방향 하나만 만든다(시작마을에서 나중에 받은 방향 그림, villageArtsReady). */
  private *warmTurnProps(id: MapId, only?: number): Generator<void, void, void> {
    const size = this.world.map.size;
    const snow = SNOW_MAPS.has(id) ? { rule: id !== DEFAULT_MAP && id !== 'fishing' } : null;
    // 만들 방향은 시작할 때 정해 둔다(만드는 사이에 화면이 돌아도 남은 소품을 건너뛰지 않게).
    const start = viewTurn();
    const targets = only !== undefined ? [only] : [1, 2, 3].map((k) => (start + k) % 4);
    for (const target of targets) {
      for (const spot of this.turnProps) {
        if (this.mapId !== id) return;
        const now = viewTurn();
        let specs: ReturnType<typeof propStrips>;
        setView(target, size);
        try {
          specs = propStrips(spot, propArt(spot.sprite as SpriteName, spot.w, spot.d));
        } finally {
          setView(now, size);
        }
        for (const spec of specs) {
          this.spriteTexture(spec.name);
          const texture = this.textures.get(spec.name);
          if (!texture.has(spec.frame)) texture.add(spec.frame, 0, spec.sx, 0, spec.width, spec.height);
          // 크리스마스 작업장: 눈을 얹은 사본(capSnow)에도 그 프레임을 미리 단다(돌릴 때 처음 만드는 그림이 없게).
          const snowy = snow ? this.snowyTexture(spec.name, snow.rule) : null;
          alphaMask(snowy ? this.textures.getFrame(snowy, this.snowyFrame(spec.name, snowy, spec.frame)) : texture.get(spec.frame));
        }
        yield;
      }
    }
  }

  /**
   * 돌린 화면에서 포탈·문·NPC 머리를 덮는 맵 그림(소품 띠, 나무, 사이 벽, 난간)은 그 방향 동안 늘 반투명하게 두고, 덮지 않게 되면 되돌린다(계획서 4.2의 1).
   * 회전 0에서는 맵 그림을 예전처럼 그대로 둔다. 놓인 블록은 놓을 때와 같은 규칙(spawnBlock)을 지금 자리로 다시 본다. 돌릴 때와 돌린 채 들어올 때 한 번씩만 본다.
   */
  private keepViewClear() {
    const r = viewTurn();
    const heads = new Set(this.npcs.all.map(({ image }) => image));
    // 작업장(2026-12-06 Q/E 2부): 소품이 자원 칸(칸 마름모와 그 바로 위 16px)을 덮어도 반투명하게 둔다. 밀밭처럼 넓은 자원 그림의 귀퉁이만 덮는 것과
    // 자원 그림끼리 덮는 것(회전 0에서도 같은 모습)은 그대로 둔다. 회전 0에서 뒤쪽 가장자리에 세운 바위 벽(채석장)이 앞 변이 되면 늘 반투명하게 둔다(제가 정한 것).
    const cells = !TURN_WORKS.has(this.mapId)
      ? []
      : [...this.spotImages].map(([key, image]) => {
          const [x, y] = key.split(',').map(Number);
          const c = tileCenter(x, y);
          return { image, box: { x: Math.round(c.x) - TILE_W / 2, y: Math.round(c.y) - TILE_H / 2 - SPOT_GUARD_LIFT, w: TILE_W, h: TILE_H + SPOT_GUARD_LIFT } };
        });
    const spotSet = new Set(this.spotImages.values());
    const boxes = this.clearBoxes?.() ?? [];
    const story = this.storyCovers();
    // 길 끝의 고리(2026-12-30): 나무와 작은 소품이 바닥의 고리를 가리면 어느 방향에서나 비치게 둔다. 건물은 통째로 비쳐 보이므로 그대로 둔다.
    const rings = this.portalSprites.flatMap(({ portal, image }) =>
      portal.light && image.visible ? [{ depth: image.depth, x: Math.round(image.x) - RING.w / 2, y: Math.round(image.y) - RING.h / 2, w: RING.w, h: RING.h }] : [],
    );
    const kept = new Set<Phaser.GameObjects.Image>();
    for (const image of this.viewCovers) {
      const front = this.frontEdgeProps.get(image)?.() ?? false;
      // 숨긴 그림(문이 안 보이는 방향의 시작마을 문 조각)은 덮개 묶음으로만 따라간다.
      const keep =
        (image.visible && image.scaleX === 1 && boxes.some((box) => image.depth > box.depth && this.keepClear.coversBox(image, box))) ||
        (image.visible && !image.getData('large') && rings.some((ring) => image.depth > ring.depth && this.keepClear.coversBox(image, ring, RING.least))) ||
        r !== 0 &&
        image.visible &&
        (front ||
          this.keepClear.coversView(image, heads, NPC_HEAD_ROWS) ||
          (!spotSet.has(image) && cells.some((cell) => image.depth >= cell.image.depth && this.keepClear.coversBox(image, cell.box))));
      if (keep) kept.add(image);
    }
    // 띠 하나라도 덮으면 그 건물·소품의 띠를 모두 같이 반투명하게 둔다. 띠마다 따로 두면 시작마을 1방향 트리처럼 세로 줄무늬가 보였다
    // (2026-12-06 사용자 "고치고 배포해 줘", 방법은 제가 정한 것: 플레이어를 가릴 때 흐리는 덩어리(CoverFader)와 같은 묶음).
    const viewSet = new Set(this.viewCovers);
    // 건물이나 계단 난간, 안내판이 고리를 많이 가리면 축사의 고리처럼 그 너머로 비친다.
    for (const { portal, image, exit } of this.portalSprites) {
      // 길 끝이 아닌 고리는 돌린 화면에서 덮는 것이 비친다(위 coversView).
      if (exit || (r && !portal.light)) continue;
      const depth = depthOf(portal.x, portal.y);
      const ring = { x: Math.round(image.x) - RING.w / 2, y: Math.round(image.y) - RING.h / 2, w: RING.w, h: RING.h };
      let hidden = 0;
      let front = depth;
      for (const cover of this.viewCovers) {
        if (!cover.visible || cover.depth <= depth || kept.has(cover)) continue;
        const n = this.keepClear.hiddenIn(cover, ring);
        hidden += n;
        if (n) front = Math.max(front, cover.depth);
      }
      const behind = hidden > (RING.w * RING.h) / 3;
      image.setDepth(behind ? front + 1 : depth).setAlpha(behind ? BEHIND_ALPHA : 1);
    }
    for (const image of [...kept]) for (const other of this.covers.groupOf(image)) if (viewSet.has(other)) kept.add(other);
    for (const image of this.viewCovers) this.covers.keep(image, story.has(image) || kept.has(image), story.has(image) ? STORY_CLEAR_ALPHA : undefined);
    for (const [key, image] of this.blockImages) {
      const [x, y, z] = key.split(',').map(Number);
      const placed = this.world.blockAtLevel(x, y, z);
      if (!placed) continue;
      const rule = this.blockKeepRule(placed, x, y);
      if (rule === 'skip') continue;
      const cover = this.keepClear.covers(image);
      if (cover === this.keptBlocks.has(image)) continue;
      if (cover) {
        this.keptBlocks.add(image);
        if (rule === 'cover') this.covers.remove(image);
        image.setAlpha(KEEP_CLEAR_ALPHA);
      } else {
        this.keptBlocks.delete(image);
        image.setAlpha(1);
        if (rule === 'cover') this.covers.add([image]);
      }
    }
  }

  /**
   * 작업장 바닥 그림을 방향 r 것으로 바꿔 낀다(2026-12-06 Q/E 2부). 돌린 바닥은 맵에 있는 동안 남겨 둔다(떠날 때 지금 방향 것만 남김, clearMap).
   * 낚시터 회전 0은 배경 그림 그림체로 다시 구운 바닥(-bd)이 있으면 그것과 배경 그림을 쓰고, 다른 방향은 배경 그림을 숨긴다.
   * 그림이 아직 없으면(굽기를 기다리지 못한 경우) 이 프레임에 굽고 그 시간을 돌려준다.
   */
  private applyWorkGround(r: number) {
    const id = this.mapId;
    const t0 = performance.now();
    const backdrop = `ground-${id}-bd`;
    // 낚시터 배경 B(2026-12-06): 배경 그림이 비치는 바닥(다 구웠으면, 회전 0은 -bd). 없으면 배경 없이 칠한 바닥이다.
    const turned = hasBackdropFloor(id) ? backdropTurnKey(id, r) : null;
    const key = turned && this.textures.exists(turned) ? turned : workGroundKey(id, r);
    let bakeMs = 0;
    if (!this.textures.exists(key)) {
      this.textures.addCanvas(key, drain(this.workGroundJob(id, r)));
      bakeMs = performance.now() - t0;
    }
    const before = this.ground.texture.key;
    this.placeGround(key);
    // 네 방향을 다 두기에는 무거운 맵이면 지금 방향과 양옆 방향만 남긴다.
    const far = workGroundKey(id, (r + 2) % 4);
    if (threeSided(id) && far !== before) removeFloorTexture(this.textures, far);
    // 그림을 읽기 전 바닥은 더 쓰지 않는다(swapGround와 같음).
    if (key === backdrop) removeFloorTexture(this.textures, workGroundKey(id, 0));
    // 배경 그림은 회전 0에서 본 한 장이다: 회전 0이거나 배경 B 바닥일 때만 보인다.
    this.workBackdrop.setShown(r === 0 || key === turned);
    if (turned) {
      // 배경 B 바닥을 깔았으면 같은 방향의 칠한 바닥은 더 쓰지 않는다.
      if (key === turned && r) removeFloorTexture(this.textures, workGroundKey(id, r));
      // 도는 중(반쯤 바꿀 때)이면 돌린 바닥은 새 방향과 바로 전 방향 두 장만 둔다(PM 결정, 7·8층과 같음). 굽는 중인 것은 둔다.
      if (this.turnMotion.busy) {
        // 회전 0 바닥(-bd)은 늘 둔다.
        for (let k = 1; k < 4; k++) {
          for (const other of [backdropTurnKey(id, k), workGroundKey(id, k)]) {
            if (other && other !== key && other !== before && !this.floorBaker.pendingKey(other)) removeFloorTexture(this.textures, other);
          }
        }
      }
    }
    return bakeMs;
  }

  /**
   * 시작마을 바닥을 방향 r 그림으로 바꿔 낀다(2026-12-06 3단계). 그림이 아직 GPU에 없으면 읽어 둔 그림을 이 프레임에 올리고 그 시간을 돌려준다
   * (보통은 누를 때 FloorBaker가 미리 올림, turnFloorsReady). 읽지도 않았으면 지금 바닥 그대로 두고 다 읽은 뒤 바꾼다(floorBaked).
   * 돌린 바닥은 지금 방향과 바로 전 방향 두 장만 GPU에 둔다(PM 결정, 7·8층·낚시터와 같음). 굽는 중인 것은 둔다.
   */
  private fieldTextureKey(r: number) {
    return fieldKey(r) + (this.dayPhase === 'evening' ? '-moon' : '');
  }

  private setFieldOffset(key: string) {
    const rect = worldRect(this.world.map.size);
    if (this.textures.get(key).source[0].width > rect.width) {
      this.groundOffsets.set(key, { x: rect.left - CAMERA_PAD_X, y: -CAMERA_PAD_Y, scale: 1 });
    } else this.groundOffsets.delete(key);
  }

  private applyField(r: number) {
    const t0 = performance.now();
    const key = this.fieldTextureKey(r);
    if (!this.textures.exists(key)) this.trimFields(this.ground.texture.key, '');
    let bakeMs = 0;
    if (!this.textures.exists(key)) {
      // 넓힌 바닥(2026-12-11 5A)은 이 프레임에 굽지 않고 FloorBaker가 나눠 구운 뒤 바꿔 낀다(floorBaked).
      if (!this.floorBaker.want(DEFAULT_MAP, r, this.world.map.size, true)) return 0;
      bakeMs = performance.now() - t0;
    }
    const before = this.ground.texture.key;
    this.setFieldOffset(key);
    this.placeGround(key);
    this.game.canvas.parentElement?.classList.remove('waiting-field');
    this.trimFields(key, before);
    return bakeMs;
  }

  private trimFields(key: string, before: string) {
    for (let k = 0; k < 4; k++) {
      for (const other of [fieldKey(k), fieldKey(k) + '-moon']) {
        if (other === key || (other === before && other.endsWith('-moon') === key.endsWith('-moon'))) continue;
        if (!this.floorBaker.pendingKey(other)) removeFloorTexture(this.textures, other);
      }
    }
  }

  private placeGround(key: string) {
    const at = this.groundOffsets.get(key);
    this.ground.setTexture(key).setPosition(at ? at.x : worldRect(this.world.map.size).left, at ? at.y : 0).setScale(at?.scale ?? 1);
    if (at && at.scale !== 1) this.applyBackdropFilter();
  }

  /**
   * 화면 회전을 r로 바꾸고 이 맵의 그림을 새 자리·새 그림으로 다시 놓는다. 그림을 새로 만들지 않고 자리·프레임·깊이만 바꾼다(놓인 것은 dressBlock 그대로).
   * 바닥 그림이 아직 없으면(들어오자마자 누름) 이 프레임에 굽는다. 2026-12-06 회전 2단계부터는 도는 애니메이션이 반쯤(45도) 돌았을 때 부른다(swapTurn).
   */
  private applyTurn(r: number) {
    const t0 = performance.now();
    const size = this.world.map.size;
    setView(r, size);
    let bakeMs = 0;
    const id = this.mapId;
    if (this.interiorFloor && (isVillaRoom(id) || TURN_FLOORS.has(id))) {
      const key = isVillaRoom(id) ? villaRoomKey(r) : floorKey(id, r);
      if (!this.textures.exists(key)) {
        this.textures.addCanvas(key, id === 'villa1' ? paintLobby(r, size) : paintInterior(id as TowerId, r, size));
        bakeMs = performance.now() - t0;
      }
      const view = interiorView(FLOORS[id as TowerId].area, r, size).view;
      const { left, top } = interiorOrigin(id as TowerId, projectView(view[0], view[1]), r, size);
      const before = this.interiorFloor.texture.key;
      this.interiorFloor.setTexture(key).setPosition(left, top);
      // 7·8층은 지금 방향과 바로 앞 방향 그림 두 장만 둔다(계획서 5.3, 제가 정한 것).
      if (BIG_FLOORS.has(id)) {
        for (let k = 0; k < 4; k++) {
          const other = interiorKey(id, k);
          if (other !== key && other !== before && !this.floorBaker.pending(id as TowerId, k)) removeFloorTexture(this.textures, other);
        }
      }
    }
    if (TURN_WORKS.has(id)) bakeMs = this.applyWorkGround(r);
    this.enterOutland(id);
    this.hills.place();
    if (id === DEFAULT_MAP) bakeMs = this.applyField(r);
    if (id === 'mine') this.placeGround(this.mine.ground(size));
    this.placeVillaDoor();
    this.xmasDecor.relayout();
    // 건물 안 층의 소품·나무·사이 벽·난간·문·간판·포탈·NPC(2026-12-06 1.5단계), 작업장 소품·자원 그림(2부)
    for (const relayout of this.viewRelayout) relayout();
    this.npcs.relayout();
    // 시작마을 부재 중 친구(앉은 자리 그림을 지금 방향으로 다시 놓음)
    this.away.relayout();
    this.residents.relayout();
    // 작업장: 길가 등 빛 자리, 일하는 칸의 흔들림 기준점, 소품 띠의 눈 사본(띠 그림을 바꿔 끼우면 원본으로 돌아감)
    this.glows.relayout();
    this.workFx.relayout();
    this.farm?.relayout();
    if (SNOW_MAPS.has(id) && (TURN_WORKS.has(id) || id === DEFAULT_MAP)) this.capSnow(id !== 'fishing' && id !== DEFAULT_MAP);
    // 놓인 것: 그림·자리·깊이, 빛 자리
    for (const [key, image] of this.blockImages) {
      const [x, y, z] = key.split(',').map(Number);
      const placed = this.world.blockAtLevel(x, y, z);
      if (!placed) continue;
      this.dressBlock(image, placed, x, y, z);
      if (this.world.map.hill) {
        if (isFloorTile(placed)) {
          this.blockChunks.remove(image, x, y);
          const list = this.floorListOf(placed, x, y);
          image.addToDisplayList(list);
          this.blockChunks.add(image, x, y, list);
        }
        this.syncRug(placed, x, y, z, image);
      }
      this.glows.removeBlock(x, y, z);
      this.glows.addBlock(placed, x, y, z, image.depth, z === CEIL_Z ? 0 : this.world.supportOf(x, y, z).lift, this.world.groundLift(x, y));
    }
    this.packMap();
    this.blockChunks.rebound();
    this.drops.relayout();
    this.souvenirs.relayout();
    this.eventRoom?.relayout();
    void this.guestSigns?.relayout();
    // 사람·펫: 보던 월드 방향 그대로 화면 좌우·앞뒤를 다시 고르고, 앉은 사람은 자세를 다시 입힌다(앉는 자리는 보이는 그림의 자리).
    this.me.refaceView();
    for (const avatar of this.others.values()) avatar.refaceView();
    for (const mate of this.mates.all.values()) mate.avatar.refaceView();
    this.fishing.relayout();
    if (this.seated) this.applyPose(this.me, this.seated.kind);
    for (const [who, pose] of this.otherPoses) {
      const avatar = this.others.get(who);
      if (avatar) this.applyPose(avatar, pose);
    }
    // 탈것은 새 방향의 자리로 바로 옮긴다.
    if (this.transit.busy) this.transit.update();
    if (this.otherRides.size) this.otherRides.update();
    if (turnMap(id)) this.keepViewClear();
    this.drawRange();
    this.drawRouteMarker();
    this.updateHover();
    this.minimapEpoch++;
    this.nextMinimapAt = 0;
    const swapMs = performance.now() - t0 - bakeMs;
    this.turnTimes.push({ r, bakeMs, swapMs });
    if (import.meta.env.DEV) console.info(`[turn] r=${r} bake ${bakeMs.toFixed(1)}ms swap ${swapMs.toFixed(1)}ms blocks ${this.blockImages.size}`);
  }

  /**
   * 발코니(2026-11-27): 바닥·외벽 그림 한 장을 층 그림 자리에 놓고, 앞 두 변의 유리 난간 조각을 칸마다 캐릭터 바로 앞 깊이로 세운다.
   * 난간 조각은 화면 밖이면 숨는 블록 덩어리에 넣는다.
   * - 7층(balcony): 그림은 늘 밤 한 벌이고 맵 밖에는 밤 도시 야경을 깐다(cityView.ts).
   * - 4층(balcony4, 같은 날 사용자 "7층 비밀의 방의 발코니와 같은 구조와 느낌으로, 대신 배경은 방금 만든 옥상배경느낌으로"): 칸·자리·카메라가 7층과 같고,
   *   바탕·문·난간·풍경을 지금 시간대 한 벌만 읽어 끼운다(cityViews.ts, 읽는 동안은 투명).
   */
  private showBalcony(id: 'balcony' | 'balcony4', corner: { x: number; y: number }) {
    const four = id === 'balcony4';
    if (four) this.phaseArt.use(['balcony4-base', 'balcony4-door-balcony', 'balcony4-rail-x', 'balcony4-rail-y', 'balcony4-rail-corner', ...skylineArt('balcony4')]);
    else this.spriteTexture('balcony/balcony-base');
    const base = this.add
      .image(corner.x - BALCONY_VIEW.left, corner.y - BALCONY_VIEW.top, four ? CITY_BLANK : 'balcony/balcony-base', four ? undefined : '__BASE')
      .setOrigin(0, 0)
      .setDepth(DEPTH_INTERIOR);
    if (four) this.phaseArt.bind(base, 'balcony4-base');
    this.mapImages.push(base);
    // 방으로 들어가는 문(여닫힘 네 장, 0번은 바탕에 그려진 문과 같음): 바닥 뒤 모서리 + (81, −10), 바탕 바로 위(캐릭터보다 뒤).
    const door = this.add
      .image(corner.x + BALCONY_DOOR_ART.x, corner.y + BALCONY_DOOR_ART.y, four ? CITY_BLANK : ensureWalkDoorTexture(this, 'balcony/door-balcony-frames'), '0')
      .setOrigin(0, 0)
      .setDepth(DEPTH_INTERIOR + 0.001);
    if (four) this.phaseArt.bind(door, 'balcony4-door-balcony');
    this.mapImages.push(door);
    this.walkDoors.push(new WalkDoor([door], this.world.portals.filter((p) => p.door)));
    // 카메라: 오른쪽 끝만 건물 오른쪽 끝에 묶는다(왼쪽과 세로는 묶지 않음). 따라가는 자리는 updateBalconyCamera가 화면 크기에 맞춘다.
    const far = 100_000;
    this.setMapBounds(corner.x + BALCONY_VIEW.right - far, -far, far, far * 2);
    this.balconyView = '';
    this.balconyCam = true;
    for (const [x, y, kind] of BALCONY_RAILS) {
      const name = `balcony/rail-${kind}` as const;
      if (!four) this.spriteTexture(name);
      const [w, h, ax, ay] = BALCONY_RAIL_ART[kind];
      const c = tileCenter(x, y);
      const image = this.add
        .image(c.x, c.y, four ? CITY_BLANK : name, four ? undefined : '__BASE')
        .setOrigin(ax / w, ay / h)
        .setDepth(depthOf(x, y) + 1.2);
      if (four) this.phaseArt.bind(image, `balcony4-rail-${kind}` as CityArt);
      this.mapImages.push(image);
      this.blockChunks.add(image, x, y);
    }
    if (four) this.skyline.show('balcony4', corner.y);
    else this.city.show();
  }

  /**
   * 빌라 로비·2층 복도·옥상(2026-11-27, 디자인 세션 11): 바닥·벽(엘리베이터 문·우편함·현관문·명패·옥탑)을 그린 그림 한 장을 층 그림 자리에 놓는다.
   * 복도는 현관문 열 개(여닫힘 그림, 텍스처 하나를 같이 씀)와 명패 이름표, 옥상은 도시 풍경(시간대 한 벌)·빌라 바깥벽 조각·바닥 색 곱하기.
   */
  private showVillaFloor(id: 'villa1' | 'villa2' | 'villa3', corner: { x: number; y: number }, left: number, top: number) {
    const art = id === 'villa1' ? LOBBY_ART : id === 'villa2' ? 'villa/hall' : 'villa/roof';
    this.spriteTexture(art);
    // 로비는 Q/E로 돈다(2026-12-06 회전 2단계 2부): 돌린 방향 그림은 그림의 픽셀로 만든다(villaLobby.ts). 돌린 채 처음 들어오면 이 프레임에 만든다.
    const r = viewTurn();
    const key = id === 'villa1' && r ? interiorKey('villa1', r) : art;
    if (!this.textures.exists(key)) this.textures.addCanvas(key, paintLobby(r, this.world.map.size));
    const floor = this.add.image(left, top, key, '__BASE').setOrigin(0, 0).setDepth(DEPTH_INTERIOR);
    this.mapImages.push(floor);
    if (id === 'villa1') this.interiorFloor = floor;
    if (id === 'villa3') this.showCityView('villa3', corner, floor);
    if (id !== 'villa2') return;
    const name = ensureWalkDoorTexture(this, 'villa/door-hall-frames');
    this.walkDoors.push(
      ...VILLA_HALL_DOORS.map(({ u, map }) => {
        const image = this.add
          .image(corner.x + u, corner.y + Math.floor(u / 2) - VILLA_ROOM_DOOR.top, name, '0')
          .setOrigin(0, 0)
          .setDepth(DEPTH_FLOOR_TILE - 0.01);
        this.mapImages.push(image);
        return new WalkDoor([image], this.world.portals.filter((p) => p.door && p.to === map));
      }),
    );
    this.paintVillaPlates();
    // 방 주인은 복도에 들어올 때 한 번 읽는다(다 읽기 전에 다른 맵으로 가면 버림).
    const visit = this.minimapEpoch;
    void this.session.villaRooms().then((rooms) => {
      if (!rooms || visit !== this.minimapEpoch) return;
      this.villaOwners = rooms;
      this.paintVillaPlates();
    });
  }

  /** 복도 명패 이름표: 주인이 있는 방만 '닉네임네 집'(빈 방은 그림의 호수만, 디자인 세션 11). 주인 목록이 바뀔 때만 다시 단다. */
  private paintVillaPlates() {
    if (this.mapId !== 'villa2') return;
    const corner = gridToWorld(VILLA_HALL[0], VILLA_HALL[1]);
    for (const { room, plate } of VILLA_HALL_DOORS) {
      const tag = `plate-${room}`;
      const owner = this.villaOwners?.get(room);
      const index = this.signs.findIndex((sign) => sign.tag === tag);
      if (index >= 0) {
        this.tags.remove(tag);
        this.signs.splice(index, 1);
      }
      if (!owner) continue;
      this.tags.add(tag, `${owner.nickname || '누군가'}네 집`, 'plate');
      this.signs.push({ tag, x: corner.x + plate, y: corner.y + Math.floor(plate / 2) - VILLA_PLATE_LIFT });
    }
  }

  /** 빌라 복도 문 포탈이 '내 방으로 하기'를 물어야 하는 문이면 그 호수: 빈 방이고 내 방이 아직 없을 때(주인 목록을 읽은 뒤). */
  private villaClaimRoom(portal: Portal): number | null {
    if (this.mapId !== 'villa2' || !portal.door || !this.villaOwners) return null;
    const room = VILLA_HALL_DOORS.find(({ map }) => map === portal.to)?.room;
    if (room === undefined || this.villaOwners.has(room)) return null;
    for (const { owner } of this.villaOwners.values()) if (owner === this.session.profile.id) return null;
    return room;
  }

  /**
   * 빌라 빈 방 문 앞에서 문 쪽으로 걸었고 내 방이 없을 때: 문을 열기 전에 확인 창 [내 방으로 하기] [그냥 들어가기] [닫기](디자인 세션 11 villa.json claim).
   * 내 방이 되면 명패를 바로 달고 들어간다. 그새 다른 사람이 가져갔으면 같은 창에 "이미 주인이 있는 방입니다."와 [그냥 들어가기] [닫기].
   */
  private askVillaClaim(portal: Portal, room: number) {
    const root = document.getElementById('hud');
    if (!root) return;
    this.villaAsking = portal;
    const modal = new Modal(root, 'villa-claim', `${room}호`).help('villa');
    this.villaModal = modal;
    const note = element('modal-note', modal.box);
    note.hidden = true;
    modal.box.querySelector('.wood-head')?.after(note);
    const enter = () => {
      this.villaAsking = null;
      if (this.mapId === 'villa2' && this.doorInFront(this.me.tile) === portal) this.startDoorPass(portal, true);
    };
    const claim = modal.button(
      '내 방으로 하기',
      async () => {
        const result = await this.session.claimVillaRoom(room);
        const rooms = await this.session.villaRooms();
        if (rooms && this.mapId === 'villa2') {
          this.villaOwners = rooms;
          this.paintVillaPlates();
        }
        if (result === 'ok' || result === 'have') {
          enter();
          return;
        }
        // 그새 다른 사람이 가져갔거나 실패했다: 같은 창에 알리고 [그냥 들어가기]만 남긴다.
        note.textContent = result === 'taken' ? '이미 주인이 있는 방입니다.' : '잠시 뒤에 다시 해 주세요.';
        note.hidden = false;
        claim.remove();
        return false;
      },
      true,
    );
    modal.button('그냥 들어가기', enter);
    modal.whenClosed(() => {
      if (this.villaAsking === portal) this.villaAsking = null;
      if (this.villaModal === modal) this.villaModal = null;
    });
  }

  /**
   * 옥상·바깥 계단 도시 풍경(2026-11-27 사용자 "우리 옥상과, 옥상 올라가는 계단 … 시티뷰를 구경할 수 있도록", 디자인 세션 9 city-views.md 0절):
   * 맵 밖에 시간대 한 벌의 풍경 층을 깔고, 바닥 앞 변 아래에 우리 건물 바깥벽(계단은 유리벽) 조각을 붙이고, 바닥 그림에 시간대 색을 곱한다.
   * 카메라 따라가기는 그대로(캐릭터 가운데)다.
   */
  private showCityView(id: 'rooftop' | 'stairs' | 'villa3', corner: { x: number; y: number }, floor: Phaser.GameObjects.Image) {
    const pinned = CITY_PINNED[id];
    this.phaseArt.use([...skylineArt(id), ...new Set(pinned.map((piece) => piece.art))]);
    this.skyline.show(id, corner.y);
    for (const piece of pinned) {
      const image = this.add
        .image(piece.x, piece.y, CITY_BLANK, piece.frame)
        .setOrigin(0, 0)
        .setDepth(DEPTH_GROUND + 0.1);
      this.mapImages.push(this.phaseArt.bind(image, piece.art, piece.frame));
    }
    this.floorTinted.push(floor);
  }

  /** 옥상·바깥 계단 바닥 그림과 소품에 지금 시간대 색을 곱한다(맵에 들어올 때와 시간대가 바뀔 때만). */
  private tintFloor() {
    const dusk = this.mapId === DEFAULT_MAP && this.dayPhase === 'evening';
    if (dusk) this.ground.setTint(SNOW ? 0xd8d6e5 : 0x91b4ed);
    else this.ground.clearTint();
    if (this.mapId === DEFAULT_MAP) {
      for (const image of this.mapImages) {
        if (image instanceof Phaser.GameObjects.Image) image.setTint(dusk ? 0xbac4ef : 0xffffff);
      }
    }
    const tint = FLOOR_TINT[this.mapId]?.[this.dayPhase];
    for (const image of this.floorTinted) {
      if (tint === undefined) image.clearTint();
      else image.setTint(tint);
    }
  }

  /**
   * 발코니에서만: 캐릭터 발이 화면 (가로 60%, 세로 62%)에 오게 따라간다(디자인 세션 8 6판). 화면 크기나 배율이 바뀔 때만 다시 셈한다.
   * 다른 맵으로 가면 showMap이 가운데 따라가기로 되돌린다.
   */
  private updateBalconyCamera() {
    const cam = this.cameras.main;
    const key = `${cam.width},${cam.height},${cam.zoom}`;
    if (key === this.balconyView) return;
    this.balconyView = key;
    const [fx, fy] = BALCONY_VIEW.playerAt;
    cam.setFollowOffset(((fx - 0.5) * cam.width) / cam.zoom, ((fy - 0.5) * cam.height) / cam.zoom);
  }

  /**
   * 이동 키 하나를 같은 칸에서 HUSH_HOLD_MS 동안 누르고 있으면 그 자리와 키로 암호문을 풀어 본다(src/game/hush.ts).
   * 맞는 자리면 그 사람만 숨은 방으로 옮기고 팝업을 띄운다. 아닌 곳에서는 아무 일도 없다.
   */
  private checkHush(time: number) {
    const code = this.keys.heldMoveKey();
    const still = code !== null && !this.traveling && !this.down && !this.me.moving;
    const place = still ? `${this.mapId}:${this.me.tile.x}:${this.me.tile.y}:${code}` : null;
    if (place !== this.hush?.place) {
      this.hush = place ? { place, since: time, tried: false } : null;
      return;
    }
    if (!this.hush || this.hush.tried || time - this.hush.since < HUSH_HOLD_MS) return;
    this.hush.tried = true;
    void openHush(this.hush.place).then((found) => {
      if (!found || !isMapId(found.map) || this.traveling || place !== this.hush?.place) return;
      sound.play('secret');
      this.travel(found.map, () => this.hud.popup(found.popup));
    });
  }

  /** 증권거래소 안: 간판과 큰 시세 전광판. 전광판 숫자는 이름표처럼 화면 위 글씨라 가격이 바뀌면 바로 고친다. */
  private showTickers() {
    const sign = gridToWorld(EXCHANGE_HALL_SIGN.x, EXCHANGE_HALL_SIGN.y);
    this.addSign(MAPS.exchange.name, sign.x, sign.y - EXCHANGE_HALL_SIGN.lift);
    this.anchorWallTag(`sign-${MAPS.exchange.name}`, EXCHANGE_HALL_SIGN.x, EXCHANGE_HALL_SIGN.y, EXCHANGE_HALL_SIGN.lift);
    for (const { stock, x } of EXCHANGE_TICKERS) {
      const tag = `ticker-${stock}`;
      this.tags.add(tag, '', 'ticker');
      const at = gridToWorld(x + 0.5, EXCHANGE_HALL[1]);
      this.signs.push({ tag, x: at.x, y: at.y - TICKER_LIFT });
      this.anchorWallTag(tag, x + 0.5, EXCHANGE_HALL[1], TICKER_LIFT);
    }
    this.paintTickers();
    void this.market.refresh();
  }

  private paintTickers() {
    if (this.mapId !== 'exchange') return;
    for (const { stock } of EXCHANGE_TICKERS) {
      const quote = this.market.quote(stock);
      const head = document.createElement('span');
      head.className = 'ticker-price';
      const icon = document.createElement('img');
      icon.className = 'ticker-icon';
      icon.alt = '';
      icon.src = STOCK_INFO[stock]?.icon ?? '';
      head.append(icon, quote ? `${quote.price.toLocaleString()}` : '-');
      // 시세판은 좁아서 등락률만 쓴다. 금액까지 보이는 건 거래 창이다.
      const change = document.createElement('span');
      const moved = quote ? priceChange(quote.price, quote.prevPrice) : null;
      change.className = `ticker-change tone-${moved?.tone ?? 'flat'}`;
      change.textContent = moved ? moved.short : '시세 받는 중';
      this.tags.setLabel(`ticker-${stock}`, head, change);
    }
  }

  /**
   * 층 안의 벽. 칸마다 상자 하나를 세우고, 내 캐릭터를 가리면 반투명해지게 한다.
   * 화면을 돌릴 수 있는 층(2026-12-06 Q/E 1.5단계)은 이음 모양을 보기 방향으로 다시 골라(뒤쪽 벽은 화면 뒤 두 변) 같은 그림 물체에 바꿔 끼운다. 회전 0이면 예전과 같다.
   */
  private showPartitions() {
    const { partitions, bounds } = this.world.map;
    const kinds = new Map(partitions.map(({ x, y, kind }) => [`${x},${y}`, kind]));
    const thinAt = (x: number, y: number) => {
      const kind = kinds.get(`${x},${y}`);
      return kind !== undefined && THIN_PARTITIONS[kind] !== undefined;
    };
    const dirs = [
      [1, 0, NEIGHBOR.px],
      [-1, 0, NEIGHBOR.nx],
      [0, 1, NEIGHBOR.py],
      [0, -1, NEIGHBOR.ny],
    ] as const;
    /** 칸 하나의 그림 이름과 세로 기준점. back은 지금 보기에서 바닥 뒤쪽 바깥(뒤쪽 벽)인지 본다. */
    const look = (x: number, y: number, kind: PartitionKind, back: (x: number, y: number) => boolean, r: number) => {
      const thin = THIN_PARTITIONS[kind];
      if (thin) {
        // 이웃한 얇은 벽과 잇는다. 콘크리트나 뒤쪽 벽은 벽이 그쪽으로 이어질 때만 붙인다.
        // 나란히 지나가는 벽까지 붙이면 칸마다 짧은 팔이 튀어나와 톱니처럼 보인다.
        /** 콘크리트 덩어리나 뒤쪽 벽(바닥 뒤 바깥) */
        const solidAt = (sx: number, sy: number) => (kinds.has(`${sx},${sy}`) && !thinAt(sx, sy)) || back(sx, sy);
        let mask = 0;
        for (const [dx, dy, bit] of dirs) if (thinAt(x + dx, y + dy)) mask |= bit;
        const line = mask;
        for (const [dx, dy, bit] of dirs) {
          if (solidAt(x + dx, y + dy) && (line === 0 || thinAt(x - dx, y - dy))) mask |= bit;
        }
        // 이음 팔은 화면 방향으로 그린다(월드 방향 비트를 보기 방향으로 돌림, 회전 0이면 그대로).
        mask = viewMask(mask, r);
        const key = `partition-${kind}-${mask}`;
        const made = !this.textures.exists(key);
        if (made) this.textures.addCanvas(key, paintThinWall(thin, mask));
        return { key, originY: thinWallOriginY(thin), made };
      }
      const { texture, height } = SOLID_PARTITIONS[kind]!;
      const key = `partition-${kind}`;
      if (!this.textures.exists(key)) this.textures.addCanvas(key, paintCube(texture, texture, height, false));
      return { key, originY: cubeOriginY(height), made: false };
    };
    /** 회전 r의 보기에서 바닥 뒤쪽 바깥인 칸(회전 0이면 x < x0 또는 y < y0) */
    const size = this.world.map.size;
    const backOf = (r: number) => {
      const [vx0, vy0] = interiorView(bounds, r, size).view;
      return (x: number, y: number) => {
        const c = turnPoint(x, y, r, size - 1);
        return c.x < vx0 || c.y < vy0;
      };
    };
    const back = backOf(viewTurn());
    const placed = partitions.map(({ x, y, kind }) => {
      const { key, originY } = look(x, y, kind, back, viewTurn());
      const c = tileCenter(x, y);
      const image = this.add.image(c.x, c.y, key).setOrigin(CUBE_ORIGIN_X, originY).setDepth(depthOf(x, y));
      this.mapImages.push(image);
      this.covers.add([image]);
      return { x, y, kind, image };
    });
    if (!TURN_FLOORS.has(this.mapId)) return;
    this.viewCovers.push(...placed.map(({ image }) => image));
    // 도는 애니메이션: 한 줄로 이어진 얇은 벽 조각은 칸 가운데를 지나는 그 줄을 밑선으로 벽처럼 비틀어 조각끼리 붙어 있게 한다
    // (자리만 옮기면 도는 동안 조각 사이가 벌어져 울타리처럼 보였음). 꺾이거나 갈라지는 조각과 콘크리트 덩어리는 자리만 옮긴다(제가 정한 것).
    for (const { x, y, kind, image } of placed) {
      if (!THIN_PARTITIONS[kind]) continue;
      const alongX = thinAt(x - 1, y) || thinAt(x + 1, y);
      const alongY = thinAt(x, y - 1) || thinAt(x, y + 1);
      if (alongX === alongY) continue;
      this.turnRigs.set(image, () => {
        const at = tileCenter(x, y);
        return { kind: 'wall', obj: image, line: [at, alongX ? tileCenter(x + 1, y) : tileCenter(x, y + 1)], at };
      });
    }
    // 다른 세 방향의 이음 모양 그림을 쉬는 프레임에 하나씩 미리 만든다(처음 돌릴 때 7·8층이 30~70ms 멈췄음, 2026-12-06).
    const start = viewTurn();
    const textures = this.textures;
    this.floorBaker.addTask(
      (function* () {
        for (const k of [1, 3, 2]) {
          const r = (start + k) % 4;
          const turned = backOf(r);
          for (const { x, y, kind } of partitions) {
            if (!THIN_PARTITIONS[kind]) continue;
            const { key, made } = look(x, y, kind, turned, r);
            if (!made) continue;
            // 돌린 뒤 포탈·문을 덮는지 볼 때 쓸 알파도 같이 읽어 둔다(처음 돌릴 때 7층이 26ms 멈췄음).
            alphaMask(textures.getFrame(key));
            yield;
          }
        }
      })(),
    );
    this.viewRelayout.push(() => {
      const turned = backOf(viewTurn());
      for (const { x, y, kind, image } of placed) {
        const { key } = look(x, y, kind, turned, viewTurn());
        const c = tileCenter(x, y);
        if (image.texture.key !== key) image.setTexture(key);
        image.setPosition(c.x, c.y).setDepth(depthOf(x, y));
      }
    });
  }


  private spotMarks?: Phaser.GameObjects.Graphics;
  /** 맵 자료의 이름 붙인 자리(hillSpots.ts). 개발 서버에서만 켜고 끈다. */
  showSpotMarks(on: boolean) {
    if (!import.meta.env.DEV) return;
    this.spotMarks?.clear();
    const id = this.mapId;
    if (!on || !isHillMap(id) || !hillMap(id).spots) return;
    const marks = (this.spotMarks ??= this.add.graphics().setDepth(DEPTH_GROUND + 0.5));
    const draw = () => drawSpots(marks, hillMap(id), (x, y) => this.world.groundLift(x, y));
    draw();
    this.viewRelayout.push(draw);
  }

  /** 이정표의 글(HillMap.signs, waySigns.ts): 이정표 그림에 가는 곳 이름을 단다. 화면을 돌려도 그 칸을 따라간다. */
  private showWaySigns(id: MapId) {
    this.showWayEnds(id);
    const signs = [...(isHillMap(id) ? (hillMap(id).signs ?? []) : []), ...wayPosts(id)];
    if (!signs.length) return;
    this.hillPosts = signs.map((at, i) => {
      const tag = `post-${i}`;
      // 기둥 그림 높이 58px, 작은 표지 33px 위(제가 정한 것)
      const lift = (at.lift ?? (at.ways ? 62 : 36)) + (this.world.map.hill?.lift(at.x, at.y) ?? 0);
      const sign = { tag, x: 0, y: 0 };
      this.tags.add(tag, at.text ?? '', at.ways ? 'post' : 'trail');
      if (!at.ways) this.tags.setHidden(tag, true);
      this.signs.push(sign);
      this.signBases.set(tag, () => gridToWorld(at.x + 0.5, at.y + 0.5));
      return { sign, at, lift, shown: !!at.ways, dodge: 0 };
    });
    const relay = () => {
      for (const post of this.hillPosts) {
        if (post.at.ways) this.tags.setLabel(post.sign.tag, ...post.at.ways.map((way) => wayPlank(wayArrow(way.to[0], way.to[1]), way.text)));
        this.placeHillPost(post);
      }
      this.hillPostKey = -1;
    };
    relay();
    this.viewRelayout.push(relay);
  }

  /** 길 끝 이름표(waySigns.ts): 건물 이름표와 같은 꼴이다. */
  private showWayEnds(id: MapId) {
    this.wayEnds = wayEnds(id).map((end) => {
      const [gx, gy] = end.at;
      const sign: Sign = { tag: `way-${end.to}`, x: 0, y: 0 };
      this.tags.add(sign.tag, end.name, 'sign');
      this.signs.push(sign);
      this.signBases.set(sign.tag, () => gridToWorld(gx, gy));
      const lift = end.lift + this.world.groundLift(Math.floor(gx), Math.floor(gy));
      const place = () => {
        const at = gridToWorld(gx, gy);
        sign.x = at.x;
        sign.y = at.y - lift;
      };
      place();
      this.viewRelayout.push(place);
      return { sign, end, lift: end.lift, near: false, arrow: '', spot: 0, w: 0, h: 0 };
    });
  }

  /** 내 칸이 바뀔 때만: 어느 길 끝이 가까운지, 이름표의 화면 크기 */
  private measureWayEnds() {
    const { x, y } = this.me.tile;
    for (const way of this.wayEnds) {
      const [gx, gy] = way.end.at;
      way.near = Math.max(Math.abs(gx - x), Math.abs(gy - y)) <= WAY_END_NEAR;
      if (way.near && !way.w) ({ w: way.w, h: way.h } = this.tags.size(way.sign.tag));
    }
    if (!this.wayEnds.some((way) => way.near)) return;
    this.wayMe = this.tags.size(this.session.profile.id);
    // 길 끝 이름이 비켜 설 다른 이름표와 이정표(글이 바뀌지 않아 크기는 한 번만 잰다)
    if (this.wayRocks.length) return;
    const ends = new Set(this.wayEnds.map((way) => way.sign));
    this.wayRocks = this.signs.filter((sign) => !ends.has(sign)).map((sign) => ({ sign, ...this.tags.size(sign.tag) }));
  }

  /**
   * 길 끝 이름의 자리: 나가는 곳이 화면에 보이면 그곳에 붙인다(위, 위가 잘리거나 가리면 아래나 옆).
   * 화면 밖이면 나에게서 그곳으로 그은 줄이 화면 가장자리와 만나는 곳에 화살표와 함께 두고, 단추나 다른 이름표에 닿으면 그 줄을 따라 안으로 당긴다.
   * 화살표가 바뀔 때만 글을 고친다.
   */
  private placeWayEnds(view: { x: number; y: number }) {
    if (!this.wayEnds.some((way) => way.near || way.arrow)) return;
    const { width, height, zoom } = this.cameras.main;
    this.measurePanels();
    const { sprite } = this.me;
    const me = { x: (sprite.x - view.x) * zoom, y: (sprite.y - view.y) * zoom };
    const held: TagBox[] = [...this.wayPanels, { x: me.x, y: me.y - HEAD_HEIGHT * zoom, ...this.wayMe }];
    if (this.wayBox) held.push(this.wayBox);
    for (const { sign, w, h } of this.wayRocks) held.push({ x: (sign.x - view.x) * zoom, y: (sign.y - view.y) * zoom, w, h });
    const free = (x: number, y: number, { w, h }: WayEndTag, gap: number) =>
      x - w / 2 >= WAY_EDGE && x + w / 2 <= width - WAY_EDGE && y - h >= WAY_EDGE && y <= height - WAY_EDGE &&
      !held.some((o) => Math.abs(o.x - x) < (o.w + w) / 2 + gap && y > o.y - o.h - gap && y - h < o.y + gap);
    for (const way of this.wayEnds) {
      if (!way.near && !way.arrow) continue;
      const x = (way.sign.x - view.x) * zoom;
      const y = (way.sign.y - view.y + way.lift) * zoom;
      let arrow = '';
      if (way.near) {
        const seen = x >= 0 && x <= width && y >= 0 && y <= height;
        // 지금 붙은 자리는 조금 더 버틴다(걷는 동안 오락가락하지 않게).
        const spots = seen ? waySpots(way, x, y, zoom) : [];
        const at = spots.findIndex(([sx, sy], i) => free(sx, sy, way, i === way.spot ? 2 : 10));
        let px: number;
        let py: number;
        if (at >= 0) {
          way.spot = at;
          [px, py] = spots[at];
        } else {
          ({ x: px, y: py } = this.edgeSpot(me, { x, y }, way, (ex, ey) => free(ex, ey, way, 4)));
          if (Math.hypot(x - px, y - py) > 40) arrow = screenArrow(x - me.x, y - me.y);
        }
        held.push({ x: px, y: py, w: way.w, h: way.h });
        this.tags.place(way.sign.tag, px, py);
      }
      if (arrow !== way.arrow) {
        way.arrow = arrow;
        this.tags.setLabel(way.sign.tag, arrow ? `${arrow} ${way.end.name}` : way.end.name);
        ({ w: way.w, h: way.h } = this.tags.size(way.sign.tag));
      }
    }
  }

  private placeHillPost(post: HillPost) {
    const base = gridToWorld(post.at.x + 0.5, post.at.y + 0.5);
    post.sign.x = base.x;
    post.sign.y = base.y - post.lift - post.dodge;
  }

  /**
   * 이정표 이름표: 샛길 표지는 가까이(TRAIL_SIGN_NEAR칸) 있을 때만 보이고, 사람 이름표와 겹치면 그 위로 비켜 선다.
   * 내 칸이나 배율이 바뀔 때만 셈한다(다른 사람이 있으면 0.5초마다 한 번 더). 매 프레임에는 수 두 개만 견준다.
   */
  private tickHillPosts(time: number) {
    if (!this.hillPosts.length && !this.wayEnds.length) return;
    const { x, y } = this.me.tile;
    const zoom = this.cameras.main.zoom;
    const key = x + y * 1000 + zoom * 1e6;
    if (key === this.hillPostKey && (time < this.hillPostAt || !this.others.size)) return;
    this.hillPostKey = key;
    this.hillPostAt = time + 500;
    this.measureWayEnds();
    if (!this.hillPosts.length) return;
    const boxes: { x: number; top: number; bottom: number; half: number }[] = [];
    const box = (id: string, { sprite }: Avatar) => {
      const size = this.tags.size(id);
      boxes.push({ x: sprite.x, top: sprite.y - HEAD_HEIGHT - size.h / zoom, bottom: sprite.y - HEAD_HEIGHT, half: size.w / 2 / zoom });
    };
    box(this.session.profile.id, this.me);
    for (const [id, avatar] of this.others) box(id, avatar);
    for (const post of this.hillPosts) {
      const { at, sign } = post;
      const shown = !!at.ways || Math.max(Math.abs(at.x - x), Math.abs(at.y - y)) <= TRAIL_SIGN_NEAR;
      if (shown !== post.shown) {
        post.shown = shown;
        this.tags.setHidden(sign.tag, !shown);
      }
      let dodge = 0;
      if (shown) {
        const size = this.tags.size(sign.tag);
        const base = gridToWorld(at.x + 0.5, at.y + 0.5);
        const bottom = base.y - post.lift;
        const tall = size.h / zoom;
        const half = size.w / 2 / zoom;
        // 한 칸 걷는 동안에도 닿지 않게 둘레를 넉넉히 본다(가로 20, 세로 12 월드 px. 제가 정한 것). 비켜 선 자리에 또 다른 이름표가 있으면 한 번 더 비킨다.
        for (let pass = 0; pass < 3 && at.lift === undefined; pass++) {
          let next = dodge;
          for (const b of boxes) {
            if (Math.abs(b.x - base.x) > b.half + half + 20) continue;
            if (bottom - dodge - tall > b.bottom + 12 || bottom - dodge < b.top - 12) continue;
            next = Math.max(next, bottom - b.top + 14);
          }
          if (next === dodge) break;
          dodge = next;
        }
        // 먼저 놓인 이정표 이름표(갈림길 기둥이 앞)도 뒤의 것이 비켜 간다.
        boxes.push({ x: base.x, top: bottom - dodge - tall, bottom: bottom - dodge, half });
      }
      if (dodge !== post.dodge) {
        post.dodge = dodge;
        this.placeHillPost(post);
      }
    }
  }

  private isNear({ x, y, w, d }: { x: number; y: number; w: number; d: number }) {
    const { tile } = this.me;
    return Math.max(x - tile.x, tile.x - (x + w - 1), y - tile.y, tile.y - (y + d - 1)) <= NEAR_ONLY_TILES;
  }

  private addSign(name: string, x: number, y: number) {
    const tag = `sign-${name}`;
    this.tags.add(tag, name, 'sign');
    this.signs.push({ tag, x, y });
  }

  private clearMap(to: MapId) {
    this.hud.clearMapNotices();
    this.otherRides.clear();
    this.plain?.leave(to);
    this.road?.leave(to);
    if (isRunMap(this.mapId) && !isRunMap(to)) void this.session.syncRegionSeeds(this.economy);
    this.mobGoal = null;
    this.mates.clear();
    for (const [id, avatar] of this.others) {
      avatar.destroy();
      this.tags.remove(id);
    }
    this.others.clear();
    this.otherLooks.clear();
    for (const image of this.blockImages.values()) image.destroy();
    this.blockImages.clear();
    for (const image of this.blockExtras.values()) image.destroy();
    this.blockExtras.clear();
    this.city.hide();
    this.skyline.hide();
    this.leaveCamp();
    this.cookSteam?.leave();
    this.floorTinted = [];
    this.doors.clear();
    this.walkDoors = [];
    this.nearOnly = [];
    this.npcs.clear();
    this.away.clear();
    this.residents.clear();
    this.residentGoal = null;
    this.chatter.clear();
    this.crowd.clear();
    this.stage.clear();
    for (const tag of this.otherPetTags.values()) {
      tag.say.remove();
      tag.name.remove();
    }
    this.otherPetTags.clear();
    this.onOtherPetGone?.();
    this.npcGoal = null;
    // 맵이 바뀌면(쓰러짐·순간이동 등) 복도의 '내 방으로 하기' 창도 닫는다.
    this.villaModal?.close();
    this.villaModal = null;
    this.villaAsking = null;
    this.doorGoal = null;
    this.windows.clear();
    this.otherPoses.clear();
    this.dropSeat();
    this.blockChunks.clear();
    this.glows.clear();
    this.torchLight.hide();
    this.keepClear.clear();
    // 건물 안 층 회전(2026-12-06 1.5단계): 굽던 것을 버리고, 이 층의 돌린 그림은 지금 방향 것만 남긴다(다시 들어오면 바로 씀). 회전 0 그림은 예전처럼 둔다.
    this.floorBaker.drop(this.outland.key(to, savedTurn(to)));
    this.dropNextMaps([to]);
    this.villageArts.clear();
    this.propsWarm.clear();
    this.turnPending = null;
    this.turnWanted = 0;
    this.turnMotion.abort();
    if (this.turnHold || this.cameras.main.useBounds === false) this.releaseTurnCamera();
    this.turnRigs.clear();
    this.frontEdgeProps.clear();
    this.turnProps = [];
    this.decorViews.clear();
    this.railDress.clear();
    this.hoveredDecor = null;
    this.decorHoverKey = '';
    this.signBases.clear();
    this.viewRelayout = [];
    this.viewCovers = [];
    this.mailboxStrips = [];
    this.keptBlocks.clear();
    if (TURN_FLOORS.has(this.mapId)) {
      for (let k = 1; k < 4; k++) if (k !== viewTurn()) removeFloorTexture(this.textures, interiorKey(this.mapId, k));
    }
    // 시작마을(3단계)도 바닥 그림은 지금 방향 것만 남긴다(다시 들어오면 바로 씀).
    if (this.mapId === DEFAULT_MAP) {
      for (let k = 0; k < 4; k++) if (k !== viewTurn() && this.ground.texture.key !== this.fieldTextureKey(k)) removeFloorTexture(this.textures, this.fieldTextureKey(k));
    }
    // 언덕·도시 맵에서 건물 안으로 들어가면 그 맵의 그림을 그대로 둔다(2026-12-26 "주택가만 오면 버벅임이 심하다"): 곧 다시 나오는데,
    // 나올 때마다 바닥과 바깥 땅을 네 방향 새로 구워 휴대폰에서 10초 넘게 느려졌다. 건물에서 다른 곳으로 가면 그때 내린다.
    const stepIn = isHillMap(this.mapId) && isIndoor(to);
    if (this.outside && this.outside !== this.mapId && this.outside !== to && !isIndoor(to)) {
      if ([0, 1, 2, 3].some((k) => this.ground.texture.key === workGroundKey(this.outside!, k))) this.ground.setTexture('__DEFAULT');
      for (let k = 0; k < 4; k++) removeFloorTexture(this.textures, workGroundKey(this.outside, k));
      this.hills.drop(this.outside);
      this.outland.drop(this.outside);
      this.outside = null;
    }
    if (isHillMap(this.mapId)) this.outside = stepIn ? this.mapId : null;
    this.hills.leave(viewTurn(), stepIn);
    this.outland.leave(this.mapId, to, stepIn);
    // 언덕 맵 바닥(한 장 8~20MB)은 방금 떠난 맵 것만 남기고 더 전에 들른 맵 것은 내린다(2026-12-21 PM이 정함, 휴대폰 메모리). 다시 들어갈 때 어두운 화면에서 새로 굽는다(bakeAhead).
    if (isHillMap(this.mapId) && to !== this.mapId) {
      for (const id of HILL_MAP_IDS) {
        if (id === this.mapId || id === to) continue;
        for (let k = 0; k < 4; k++) removeFloorTexture(this.textures, workGroundKey(id, k));
        this.hills.drop(id);
      }
    }
    // 작업장(2026-12-06 Q/E 2부)도 돌린 바닥 그림은 지금 방향 것만 남긴다. 회전 0 바닥은 예전처럼 둔다.
    if (TURN_WORKS.has(this.mapId) && !stepIn) {
      for (let k = 1; k < 4; k++) if (k !== viewTurn()) removeFloorTexture(this.textures, workGroundKey(this.mapId, k));
      // 낚시터 배경 B: 돌린 바닥은 지금 방향 것만 남긴다(그 방향 칠한 바닥은 지움). 회전 0 바닥(-bd)과 무늬(backdropTurn)는 둔다.
      if (hasBackdropFloor(this.mapId)) {
        const id = this.mapId;
        const r = viewTurn();
        const drop = [1, 2, 3].filter((k) => k !== r).map((k) => backdropTurnKey(id, k));
        if (r && this.textures.exists(backdropTurnKey(id, r))) drop.push(workGroundKey(id, r));
        // 도는 중에 떠나 지금 바닥이 지울 그림이면 비워 둔다(다음 맵 그림은 showMap이 낌).
        if (drop.includes(this.ground.texture.key)) this.ground.setTexture('__DEFAULT');
        for (const key of drop) removeFloorTexture(this.textures, key);
      }
      // 돌린 채 배경 그림 그림체 바닥을 다 구웠으면 그림을 읽기 전 바닥은 더 쓰지 않는다(회전 0에서는 swapGround가 지움).
      if (hasBackdropFloor(this.mapId) && this.textures.exists(`ground-${this.mapId}-bd`) && this.ground.texture.key !== workGroundKey(this.mapId, 0)) {
        removeFloorTexture(this.textures, workGroundKey(this.mapId, 0));
      }
    }
    for (const { image, tag } of this.portalSprites) {
      image.destroy();
      this.tags.remove(tag);
    }
    this.portalSprites = [];
    for (const { tag } of this.signs) this.tags.remove(tag);
    this.signs = [];
    this.hillPosts = [];
    this.wayEnds = [];
    this.doorSigns = [];
    this.wayRocks = [];
    this.hillPostKey = -1;
    this.covers.clear();
    this.borders.clear();
    this.xmasDecor.clear();
    this.workFx.clear();
    this.spotImages.clear();
    this.gale.leave();
    this.starSea.leave();
    this.abyssSea.leave();
    this.boneWind.leave();
    this.caveDrip.leave();
    this.castleAir.leave();
    this.hellAir.leave();
    this.ashAir.leave();
    this.denAir.leave();
    for (const image of this.mapImages) image.destroy();
    this.mapImages = [];
    this.mapSheet.clear();
    // 도시 풍경 그림은 그 맵에 있을 때만 GPU에 둔다(그림 물체를 지운 뒤에 지움).
    this.phaseArt.leave();
    // 건물 안 나가는 문 그림도 건물 안에 있을 때만 둔다(다음 맵이 건물 안이면 showExitDoor가 다시 올림).
    if (this.textures.exists('doors/exit-doors')) this.textures.remove('doors/exit-doors');
    this.bullets.clear();
    this.drops.clear();
    this.souvenirs.leave();
    this.fishing.leave();
    this.mine.leave();
    this.transit.leave();
    this.cables.leave();
    this.sights.leave();
    this.barnGap.leave();
    this.eventRoom?.leave();
    this.eventRoom = undefined;
    this.guestSigns?.leave();
    this.guestSigns = undefined;
    this.guestLooks = undefined;
    this.endGlance();
    this.storyPlace = undefined;
    this.storyRoad = undefined;
    this.changingAct = false;
    this.storyKey = this.guestSeat = '';
    this.justCame = true;
    this.cameTile = undefined;
    this.cameAt = performance.now();
    if (this.storyGuide?.show('')) guestTasks.tell(undefined);
    this.rumor = undefined;
    this.eventArt.clear();
    this.plays.leave();
    this.school?.leave();
    this.riverPlay.leave();
    this.pressMarks?.clear();
    this.stopMonsters();
    this.orchard?.destroy();
    this.orchard = null;
    this.ranch?.destroy();
    this.ranch = null;
    this.farm?.destroy();
    this.farm = null;
    this.farmSails?.destroy();
    this.farmSails = null;
    this.advField?.destroy();
    this.advField = null;
    this.groundUi.setHint(null);
    this.groundUi.setTip(null);
    this.hideFarmPanel();
    this.dropCampTextures();
  }

  update(time: number) {
    // Phaser의 delta는 포커스가 바뀐 뒤 잠시 16.7ms로 묶여 프레임이 낮으면 움직임이 느려진다.
    const delta = Math.min(this.game.loop.rawDelta, MAX_FRAME_MS);
    // 맵 바깥 풍경 그림 띠를 한 프레임에 하나씩 올리고, 배경 위 바닥을 조금씩 굽는다(올릴 것이 없으면 바로 돌아옴).
    this.workBackdrop.step();
    this.stepFloorJob();
    this.stepFloorBaker();
    if (this.cameras.main.visible) this.snow.update(time);
    if (this.stick?.live) this.watchStick(this.stick);
    this.advancePlayer(delta);
    this.easeTurnCamera(delta);
    this.trackPetActivity(delta);
    this.updatePress(time);
    this.checkHush(time);
    if (time >= this.npcMarksAt) this.refreshNpcMarks(time);
    for (const avatar of this.others.values()) avatar.update(delta);
    if (this.mates.all.size) this.mates.update(delta);
    if (this.escort && !this.said.has(this.mapId)) this.escortLine();
    if (!this.traveling && !this.turnMotion.busy) this.trip?.update();
    this.myMate.watch(this.me.tile);
    this.updateVision();
    this.bullets.update(delta);
    this.monsters?.update(delta);
    this.farmSails?.update(time, !this.turnMotion.busy && this.outland.showing === this.outland.key('farm', viewTurn()), viewTurn());
    if (this.farm) {
      this.farm.update(time);
      this.checkTendHold();
    }
    if (this.me) this.gloom.track(this.me.sprite);
    this.updateWork();
    this.workFx.update(delta);
    if (this.fishing.active) this.fishing.update(delta);
    if (this.mine.inside) this.mine.update();
    // 놀이 기구를 먼저 옮긴다. 탄 사람은 방금 그린 자리에 앉는다.
    this.fair?.update(this.serverNow());
    this.fairFun?.update(time);
    this.downtown?.update(this.serverNow());
    if (!this.turnMotion.busy) this.store?.update(this.serverNow());
    this.riverside?.update(this.serverNow());
    this.riverPlay.update(this.serverNow());
    if (this.transit.busy) this.transit.update();
    else if (VIEW3D_ON && this.me) this.transit.preload(this.me.tile);
    if (this.otherRides.size) this.otherRides.update();
    this.cables.update(delta);
    this.updateAim();
    this.updateTorches(time);
    this.updateDoors(time);
    this.updateWalkDoor(time);
    this.npcs.watch(this.me.tile);
    if (this.orchard && !this.turnMotion.busy) {
      this.orchard.update(time, this.me.tile, this.canAct && !this.traveling);
    }
    if (this.ranch && !this.turnMotion.busy) this.ranch.update(time, this.me.tile, this.canAct && !this.traveling);
    this.npcs.update(time, this.cameras.main.worldView);
    this.residents.update(time, this.cameras.main.worldView);
    if (this.balconyCam) this.updateBalconyCamera();
    if (this.city.active) this.city.update(delta);
    this.updateReload();
    this.updateAutoFire();
    this.animatePortals(time);
    this.covers.update(time, this.me.sprite);
    this.hills.fadeFor(this.me.tile.x, this.me.tile.y);
    this.updateHover();
    const picking = this.updateUseHint(time);
    this.updateFarmPanel(picking);
    this.tickHillPosts(time);
    // 창이 게임 화면을 덮은 동안(카메라를 끔)에는 이름표를 옮기지 않는다. 걷힌 프레임에 바로 맞춘다.
    if (this.cameras.main.visible) this.placeNameTags();
    if (time >= this.nextTagRangeAt) {
      this.nextTagRangeAt = time + TAG_RANGE_MS;
      const pointer = this.input.activePointer;
      // 바뀌지 않으면 setHidden이 DOM을 고치지 않는다.
      for (const spot of this.nearOnly) this.tags.setHidden(spot.tag, !this.isNear(spot));
      this.tags.range(this.session.profile.id, this.cameras.main.zoom, pointer.wasTouch && !pointer.isDown ? null : pointer, this.petSideNames());
    }
    if (time >= this.nextSceneAt) {
      this.nextSceneAt = time + SCENE_CHECK_MS;
      this.tickScenes(time);
    }
    if (time >= this.nextChatterAt) {
      this.nextChatterAt = time + CHATTER_CHECK_MS;
      this.chatter.tick(time, this.chatterSpeakers());
      this.crowd.tick(time, this.crowdSpeakers(), this.cameras.main.zoom);
    }
    this.pressMarks?.update(time);
    this.updateMinimap(time);
    this.updateChapterMap(time);
    this.updateWorldMap(time);
    // 거래소 안에 있으면 시세판을 1분마다 새로 받는다(Market.refresh가 1분 안에는 건너뛴다).
    if (this.mapId === 'exchange') void this.market.refresh();
  }

  /** 탈것에 탄 사람(rideView.ts Passenger): 앉히거나 숨긴다. 숨은 남의 이름표는 탈것 위에 둔다(placeNameTags). */
  private passenger(avatar: Avatar, tag: string | null): Passenger {
    return {
      portrait: () => {
        const image = avatar.sprite;
        return image.scene && image.texture.has('sitBack') ? image.texture.get('sitBack') : undefined;
      },
      seat: (at) => {
        // 타고 있는 동안 치운 사람(헤어짐, 맵을 떠남)은 건드리지 않는다.
        if (!avatar.sprite.scene) return;
        if (!at) return avatar.setPosture(null);
        const frame = at.back ? 'sitBack' : 'sit';
        const { w, h, ax, ay } = lookBody().frames[frame];
        avatar.setPosture({ kind: 'sit', frame, x: Math.round(at.x * 2) / 2, y: Math.round(at.y * 2) / 2, originX: (at.flip ? w - ax : ax) / w, originY: ay / h, flip: at.flip, depth: at.depth });
      },
      hide: (hidden) => {
        if (!avatar.sprite.scene) return;
        avatar.setHidden(hidden);
        if (tag) this.tags.setHidden(tag, hidden);
      },
    };
  }

  /** 탈것에 함께 타는 사람들: 그 사람이 첫째 */
  private ridersOf(id: string, avatar: Avatar): Passenger[] {
    const mine = id === this.session.profile.id;
    const riders = [this.passenger(avatar, mine ? id : null)];
    const mate = this.mates.of(id);
    if (mate) {
      mate.aboard = true;
      riders.push(this.passenger(mate.avatar, null));
    }
    return riders;
  }

  /** 밤에 탈것을 따라가는 빛(HillRide.lit): 타는 사람마다 하나. 맵에 들어와 처음 쓸 때 만들고 그 뒤로는 옮기기만 하며, 내린 사람의 것은 다음 사람이 쓴다. */
  private rideLight(id: string, at: { x: number; y: number } | null) {
    if (this.rideLamps.map !== this.mapId) this.rideLamps = { map: this.mapId, all: [] };
    const { all } = this.rideLamps;
    let lamp = all.find((each) => each.id === id);
    const night = this.dayPhase === 'evening' || this.dayPhase === 'dawn';
    if (!at || !night) {
      lamp?.light.setStrength(0);
      if (lamp) lamp.id = null;
      return;
    }
    lamp ??= all.find((each) => each.id === null);
    if (!lamp) all.push((lamp = { id, light: this.glows.addSteady('glow-ride-lamp', GLOW_LOOKS.river_light, at) }));
    lamp.id = id;
    lamp.light.setStrength(1);
    lamp.light.moveTo(at);
  }

  /** 물 위 탈것이 지나는 칸의 물 높이와 다리(rideView.ts RideHost.afloat) */
  private waterUnder(x: number, y: number): ReturnType<RideHost['afloat']> {
    const { hill } = this.world.map;
    if (!hill) return { lift: 0, bridged: false };
    const lift = hill.floorAt(x, y) * TERRACE;
    const bridged = hill.floorAt(x, y) !== hill.levelAt(x, y);
    // 다리 밑과 다리 둘레: 상판 그림은 칸마다 깊이가 달라, 칸 깊이만으로는 배의 일부만 상판 뒤로 가고 탄 사람은 앞에 남는 식으로 어긋난다.
    // 다리 밑에서는 둘레의 상판 모두보다 뒤에 둔다. 다리 밖에서는 다리 전체의 어느 쪽에 있는지로 정한다: 화면 앞쪽 변 밖이면 상판 모두보다 앞, 뒤쪽 변 밖이면 모두보다 뒤.
    let low = Infinity;
    let high = -Infinity;
    let x0 = Infinity;
    let x1 = -Infinity;
    let y0 = Infinity;
    let y1 = -Infinity;
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        const nx = x + dx;
        const ny = y + dy;
        if (!this.world.inBounds(nx, ny) || hill.floorAt(nx, ny) === hill.levelAt(nx, ny)) continue;
        const cover = this.hills.coverDepth(nx, ny);
        if (cover === null) continue;
        low = Math.min(low, cover);
        high = Math.max(high, cover);
        x0 = Math.min(x0, nx);
        x1 = Math.max(x1, nx);
        y0 = Math.min(y0, ny);
        y1 = Math.max(y1, ny);
      }
    }
    if (low === Infinity) return { lift, bridged };
    if (bridged) return { lift, bridged, under: low - 0.5 };
    // 지금 보기에서 x와 y가 커지는 쪽이 화면 앞인지
    const fx = depthOf(1, 0) > depthOf(0, 0);
    const fy = depthOf(0, 1) > depthOf(0, 0);
    const front = (fx ? x > x1 : x < x0) || (fy ? y > y1 : y < y0);
    const back = (fx ? x < x0 : x > x1) || (fy ? y < y0 : y > y1);
    // 다리에서 두 칸 넘게 떨어지면 그림이 걸치지 않는다.
    if (front === back || Math.max(x0 - x, x - x1, y0 - y, y - y1) > 2) return { lift, bridged };
    return front ? { lift, bridged, over: high + 0.5 } : { lift, bridged, under: low - 0.5 };
  }

  /** 탈것에 탄 사람이 있는 화면 자리(없으면 undefined) */
  private rideViewOf(avatar: Avatar) {
    if (avatar === this.me) return this.transit.view;
    if (!this.otherRides.size) return undefined;
    for (const [id, other] of this.others) if (other === avatar) return this.otherRides.of(id);
    return undefined;
  }

  private get canAct() {
    if (VIEW3D_ON && this.viewingArts) return false;
    const windowOpen =
      this.hud.isOpen ||
      this.office.isOpen ||
      this.dungeonWindow.isOpen ||
      this.coop.isOpen ||
      this.shop.isOpen ||
      this.cityShop?.isOpen ||
      this.stallWindow?.isOpen ||
      this.gearWindow?.isOpen ||
      this.forge.isOpen ||
      this.castle.isOpen ||
      this.fame.isOpen ||
      this.board.isOpen ||
      this.exchange.isOpen ||
      this.elevator.isOpen ||
      this.casino.isOpen ||
      this.adventureWindow.isOpen ||
      this.chat.isOpen ||
      this.advField?.levelUpOpen === true ||
      anyModalOpen();
    // 입구에서 기다리는 동안에는 모닥불을 거두면 서버의 답이 아직 없어도 움직일 수 있다.
    const busy = this.openingTrip ? !!this.openingTrip.hold : this.plain?.busy;
    return !windowOpen && !this.meetingGuest && !this.traveling && !this.down && !this.advBusy && !busy;
  }

  private advancePlayer(delta: number) {
    const wasMoving = this.me.moving;
    this.me.update(delta);
    if (wasMoving) this.movedAt = this.time.now;
    if (this.traveling || this.down) return;
    if (this.mobGoal && !this.canAct) this.dropChase();
    if (this.doorPass) {
      this.advanceDoorPass();
      return;
    }

    // F는 발밑에 주울 것이 있으면 줍고, 없으면 일을 시작하거나 멈춘다.
    // 맞닿은 칸에 쓸 수 있는 가구가 있으면 쓴다(앉기·눕기, 등 켜고 끄기, 커튼, 상자, 2026-11-27).
    // 이야기 범위 안 NPC가 있으면 줍기 다음으로 말을 건다(2026-11-28 doors-npc.json talk.pc).
    // F가 하는 일의 차례를 바꾸면 화면 안내(nextUse)도 같은 차례로 바꾼다.
    // 낚시에서 물었거나 당기는 중에는 걷기와 뛰기를 받지 않고 F는 낚시가 받는다(game/fishing.ts).
    if (this.fishing.locked) {
      this.keys.takeDirection();
      this.keys.takeJump();
      if (this.keys.takeWork()) this.fishing.key();
      return;
    }
    // 탈것에 탄 동안(game/cityTransit.ts)은 걷기와 뛰기를 받지 않고 F는 내리기다.
    if (this.transit.locked) {
      this.keys.takeDirection();
      this.keys.takeJump();
      if (this.keys.takeWork() && this.canAct) this.transit.getOff();
      return;
    }
    // 솟는 바람에 실려 가는 동안(plainGusts.ts)은 아무 조작도 받지 않는다.
    if (this.me.gliding) {
      this.keys.takeDirection();
      this.keys.takeJump();
      this.keys.takeWork();
      return;
    }
    const pressedF = this.keys.takeWork() && this.canAct;
    if (pressedF && !this.storyWalking) this.restTrail();
    if (pressedF && !this.storyWalking && !this.riverPlay.key() && !this.tryPickUp() && !this.storyComing() && !this.storyKeyPress('door') && !this.landmarkKey() && !this.storyKeyPress(true) && !(this.eventRoom?.greeting && this.eventRoom.key()) && !this.wayKey() && !this.looks?.key(this.me.tile) && !this.eventRoom?.key() && !this.talkNpcKey() && !this.campFuelKey() && !this.cookKey() && !this.orchard?.key() && !this.ranch?.key(this.me.tile) && !this.farmKey() && !this.personKey(true) && !this.treeKey() && !this.plays.seatKey() && !this.useFurniture() && !this.greetResidentKey() && !this.mine.key() && !this.fishKey() && !this.transit.key() && !this.sights.key() && !this.barnGap.key() && !this.plays.key() && !this.personKey(false) && !this.storyKeyPress(false)) this.toggleWork();

    if (this.keys.takeJump() && this.canAct && !this.me.jumping && !this.me.hopping) {
      this.restTrail();
      if (this.seated) this.standUp();
      else if (!this.me.cycling) this.jump();
    }

    if (this.me.moving) {
      this.steer();
      return;
    }

    if (wasMoving) this.readyPortrait();
    if (!this.route.length) this.storyWalk = false;
    if (this.journeyGoal && !this.route.length) {
      const { at, open } = this.journeyGoal;
      this.journeyGoal = undefined;
      if (at.x === this.me.tile.x && at.y === this.me.tile.y) { open(); return; }
    }
    // 막 도착했을 때만 탄다. 창을 닫은 뒤 그 자리에서 다시 열리지 않게 한다.
    const portal = wasMoving ? this.world.crossingAt(this.me.tile.x, this.me.tile.y) : undefined;
    if (portal) {
      if (portal.to === 'dungeon') this.dungeonWindow.open();
      else if (portal.to === 'adventure' && !portal.old) this.openRoadEnd();
      else if (portal.to === 'adventure') void this.adventureWindow.open();
      else if (portal.to === 'fame') void this.fame.open();
      else if (portal.to === 'board') this.board.open();
      else if (portal.to === 'panel') this.elevator.open(this.elevatorFloor, this.mapId === 'villa_lift');
      else if (portal.to === LIFT) this.openLift();
      else if (this.rideEscalator(portal)) return;
      else if (this.openNpcWindow(portal.to, null)) return;
      else if (isAdventure(portal.to)) void this.goAdventureMap(portal.to);
      else this.travel(portal.to, undefined, portal.arrive, portal.edge === true);
      return;
    }
    if (this.justCame) this.seeEntry();
    if (wasMoving) {
      this.souvenirs.step(this.me.tile);
      this.barnGap.step(this.me.tile);
      this.eventRoom?.step(this.me.tile);
      this.hearRumor();
    }
    if (wasMoving && !this.route.length) this.transit.arrived(this.me.tile);
    if (wasMoving && !this.route.length) {
      this.sights.arrived(this.me.tile);
      this.barnGap.arrived(this.me.tile);
      this.eventRoom?.arrived(this.me.tile);
      this.guestLooks?.arrived(this.me.tile);
    }
    if (VIEW3D_ON && wasMoving) {
      const nearby = this.plays.artsNear();
      const near =
        nearby === 'beat' ? 'beat-stage' : nearby === 'pottery' ? 'wheel' : nearby === 'piano'
          ? 'piano'
          : nearby === 'replay'
            ? 'theater'
            : this.mapId === 'arts_gallery' && (this.me.tile.x <= 18 || this.me.tile.y <= 18)
              ? 'gallery'
              : isTower(this.mapId) && this.tilesInReach().some((t) => this.placedPiano(t))
                ? 'piano'
                : this.mapId === 'cityriver' && Math.hypot(this.me.tile.x - 18, this.me.tile.y - 47) <= 6 ? 'lanterns'
                : this.sights.nearScope(this.me.tile);
      if (near && !this.artsReady.has(near)) {
        this.artsReady.add(near);
        void import('../view3d').then((api) => api.preloadView3D(near)).catch(() => this.artsReady.delete(near));
      }
    }
    if (wasMoving && !this.route.length) this.plays.arrived(this.me.tile);
    if (wasMoving && !this.route.length) this.mine.arrived(this.me.tile);
    if (this.plays.running) this.plays.tick(this.me.tile);
    if (wasMoving) this.fishing.arrived(this.me.tile, this.route.length);
    // 트리 앞 칸에 막 섰다(트리를 눌러 걸어온 때만): 꾸미기 창(2026-12-04)
    if (wasMoving && this.treeGoal && XMAS_STAND.some((t) => t.x === this.me.tile.x && t.y === this.me.tile.y)) {
      this.treeGoal = false;
      this.openTree();
      return;
    }
    if (wasMoving && this.fuelGoal && !this.route.length) {
      this.fuelGoal = false;
      if (this.campFuelKey()) return;
    }
    // 마을 우편함 칸에 막 섰다: 우편함 창(2026-12-04). 창을 닫은 뒤 그 자리에서 다시 열리지 않게 도착할 때만.
    if (wasMoving && this.away.isMailbox(this.me.tile) && this.canAct) {
      this.onMailbox?.();
      return;
    }
    // 휴대폰에서 누른 문 앞 칸에 닿았다: 문으로 넘어간다.
    if (this.doorGoal && !this.route.length && this.canAct) {
      const goal = this.doorGoal;
      this.doorGoal = null;
      if (goal.landing.x === this.me.tile.x && goal.landing.y === this.me.tile.y) {
        this.startDoorPass(goal);
        return;
      }
    }
    // 누른 NPC 쪽으로 걸어 범위 안에 닿았다: 말을 건다(길이 막혀 범위 밖에서 멈췄으면 하지 않음).
    if (this.npcGoal && !this.route.length) {
      const npc = this.npcGoal;
      this.npcGoal = null;
      if (this.canAct && this.npcs.all.includes(npc) && inTalkRange(npc.spec, this.me.tile)) {
        this.talkTo(npc);
        return;
      }
    }
    // 누른 자리 옆 칸에 닿았다: 앉는다(길이 막혀 손이 닿지 않는 데서 멈췄으면 하지 않음).
    if (this.seatGoal && !this.route.length && !this.me.moving) {
      const seat = this.seatGoal;
      this.seatGoal = null;
      if (this.canAct && inReach(this.me.tile, seat) && this.useFurniture(seat)) {
        if (seat.lunch && this.mapId === 'school_canteen' && this.seated) {
          this.me.eat(seat.lunch, eatSound);
          this.session.sendSnack(seat.lunch);
        }
        return;
      }
    }
    // 누른 주민 쪽으로 걸어 범위 안에 닿았다: 인사한다(주민이 그사이 멀어졌으면 하지 않음).
    if (this.residentGoal && !this.route.length) {
      const resident = this.residentGoal;
      this.residentGoal = null;
      if (this.canAct && this.residents.all.includes(resident) && this.residents.inRange(resident, this.me.tile)) {
        this.greetResident(resident);
        return;
      }
    }
    // 누른 몬스터의 옆 칸에 닿았다: 싸운다.
    if (this.advPending && !this.route.length) {
      const m = this.advPending;
      this.advPending = null;
      if (this.canAct && Math.max(Math.abs(m.x - this.me.tile.x), Math.abs(m.y - this.me.tile.y)) === 1) this.bumpMonster(m);
    }
    // 화면 회전(Q/E): 걸음이 끝난 자리에서 돈다. 도는 동안에는 새 걸음을 시작하지 않는다(누르고 있는 방향 키는 다 돈 뒤에 이어 걷는다, 제가 정한 것).
    if (this.turnWanted && !this.turnMotion.busy && !this.turnPending) this.runTurn();
    if (this.turnMotion.busy || this.turnPending) return;
    const dir = this.keys.takeDirection();
    if (dir && this.canAct) {
      this.restTrail();
      this.storyWalk = false;
      this.clearRoute();
      this.road?.via(null);
      this.mobGoal = null;
      this.advPending = null;
      this.workGoal = null;
      this.doorGoal = null;
      this.npcGoal = null;
      this.seatGoal = null;
      // 앉았거나 누웠으면 먼저 일어나 들어온 칸에 선다.
      if (this.seated) {
        this.standUp();
        return;
      }
      // 문 앞 칸에서 문 쪽(벽 문은 dy −1, 마을 건물 문·나가는 문은 문마다 다름)으로 걸으면 문으로 넘어간다.
      const doorAhead = this.doorInFront(this.me.tile, dir);
      if (doorAhead) {
        this.startDoorPass(doorAhead);
        return;
      }
      this.beginStep(this.me.tile, dir);
    } else if (this.route.length && this.canAct) {
      this.followRoute();
    } else if (this.mobGoal && this.canAct) {
      this.chaseMob();
    } else if (this.workGoal && this.canAct) {
      this.reachWork();
    } else if (this.trail?.walking && this.canAct) {
      this.walkTrail();
    }
  }

  /**
   * 휴대폰에서 화면에 손가락을 댔다. 무기를 들고 다른 플레이어(던전은 몬스터)를 누르면 바로 그쪽으로 공격하고 손을 뗄 때까지 연사한다.
   * 그 밖에는 손을 뗄 때(touchUp) 할 일을 정하고, 오래 누르면 블록을 회수한다(updatePress).
   */
  private touchDown(pointer: Phaser.Input.Pointer) {
    const { pointer1, pointer2 } = this.input;
    const stick = this.pulling ? this.stick : null;
    // 당기기: 먼저 댄 손가락이 당기거나 공격하거나 캐는 중이면 둘째 손가락은 따로 일하고, 가만히 있으면 둘 다 아무 일도 하지 않는다.
    const first = this.press?.pointer;
    if (pointer1.isDown && pointer2.isDown && (!stick || (first && first !== pointer && stick.rests(first)))) {
      // 두 손가락: 누르기와 연사를 멈춘다.
      this.press = null;
      this.firing = null;
      stick?.drop();
      return;
    }
    const w = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
    // 광산: 맞닿은 바위나 광맥을 누르면 누르고 있는 동안 캔다(걷기로 넘기지 않음, game/mine.ts).
    if (this.mine.press(w.x, w.y, (x, y) => this.groundAtPoint(x, y))) {
      this.press = null;
      this.clearRoute();
      // 바위 위에 댄 손가락도 당기면 걷는다(캐기는 mine의 held가 멈춘다).
      stick?.arm(pointer);
      return;
    }
    const arm = this.inventory.selectedArm;
    if (arm && this.workStartedAt === null && this.tappedTarget(w.x, w.y)) {
      this.press = null;
      this.clearRoute();
      this.workGoal = null;
      this.firing = pointer;
      this.attack(arm);
      return;
    }
    stick?.arm(pointer);
    this.press = { pointer, x: pointer.x, y: pointer.y, wx: w.x, wy: w.y, at: this.time.now, checked: false };
  }

  private touchUp(pointer: Phaser.Input.Pointer) {
    const press = this.press;
    if (press?.pointer !== pointer) return;
    this.press = null;
    // 전화처럼 화면이 손가락을 빼앗은 것(touchcancel)은 누르기로 치지 않는다.
    if (pointer.wasCanceled || !this.canAct) return;
    this.tap(press.wx, press.wy);
    // 당겨 걷는 중에 멀리 있는 사람이나 물건을 눌렀으면 당기기를 놓고 그쪽으로 간다(그대로 두면 다음 걸음이 길을 지운다).
    if (this.route.length && this.stick?.live) this.stick.drop();
  }

  /** 조작 방식이 '당기기'인지(손가락 화면에서만) */
  private get pulling() {
    return this.stick !== null && touchMode() === 'pull';
  }

  /** 당기기를 시작해도 되는지: 창, 탈것, 물고기를 당기는 중에는 안 된다. */
  private get canPull() {
    return this.canAct && !this.transit.locked && !this.fishing.locked;
  }

  /** 당기기: 손가락이 움직였다. PULL_PX를 넘으면 짧게 누르기가 아니고, 맡은 손가락이면 그쪽으로 걷는다. */
  private touchMove(pointer: Phaser.Input.Pointer) {
    const press = this.press;
    if (press?.pointer === pointer && Math.hypot(pointer.x - press.x, pointer.y - press.y) > PULL_PX) this.press = null;
    const stick = this.stick!;
    if (stick.pulls(pointer)) stick.move(pointer, true);
    else if (stick.rests(pointer)) stick.move(pointer, this.canPull);
  }

  /** 당기는 동안 매 프레임: 창이 열리거나 맵을 옮기거나 탈것에 타면 멈춘다. 길 끝에서 이어진 맵으로 걸어 넘어갈 때는 그대로 둔다. */
  private watchStick(stick: Stick) {
    if (this.canPull || (this.traveling && this.crossing)) stick.paint();
    else stick.drop();
  }

  /** 이 맵의 카메라 범위(화면이 더 넓으면 fitMapBounds가 가운데를 맞춰 넓힘) */
  private readonly mapBounds = { x: 0, y: 0, width: 0, height: 0 };

  private setMapBounds(x: number, y: number, width: number, height: number) {
    Object.assign(this.mapBounds, { x, y, width, height });
    this.fitMapBounds();
  }

  /**
   * 화면이 맵 카메라 범위보다 넓거나 높으면 범위를 화면 크기로 넓히되 가운데는 그대로 둔다(2026-12-07 사용자 "배경이 노트북이나 보면 잘리거나, 어색하다").
   * Phaser는 화면이 범위보다 넓으면 범위 왼쪽(위쪽)에 붙여서 오른쪽(아래쪽)에만 빈 곳이 몰렸다. 화면 크기나 배율이 바뀔 때마다 다시 맞춘다.
   */
  private fitMapBounds() {
    const cam = this.cameras.main;
    const b = this.mapBounds;
    if (!b.width) return;
    const width = Math.max(b.width, cam.width / cam.zoom);
    const height = Math.max(b.height, cam.height / cam.zoom);
    cam.setBounds(b.x + (b.width - width) / 2, b.y + (b.height - height) / 2, width, height);
  }

  /** 화면 배율을 정해 둔 단계(ZOOM_LEVELS)로 한 칸 올리거나(1) 내린다(-1). 도트가 뭉개지지 않게 단계로만 바꾸고 이 브라우저에 기억한다. */
  stepZoom(step: 1 | -1) {
    if (performance.now() < this.nextZoomAt) return;
    this.nextZoomAt = performance.now() + ZOOM_STEP_MS;
    const cam = this.cameras.main;
    const at = ZOOM_LEVELS.indexOf(nearestZoom(cam.zoom));
    const next = ZOOM_LEVELS[Math.max(0, Math.min(ZOOM_LEVELS.length - 1, at + step))];
    if (next === cam.zoom) return;
    cam.setZoom(next);
    this.fitMapBounds();
    this.applyBackdropFilter();
    try {
      localStorage.setItem(ZOOM_KEY, String(next));
    } catch {
      // 저장하지 못해도 지금 화면에서는 바뀐다.
    }
  }

  /** 지금 배율에서 더 키우거나(1) 줄일(-1) 단계가 남았는지 */
  canZoom(step: 1 | -1) {
    return ZOOM_LEVELS[ZOOM_LEVELS.indexOf(nearestZoom(this.cameras.main.zoom)) + step] !== undefined;
  }

  /** 휴대폰에서 블록을 오래 누르면(손가락을 거의 움직이지 않고 LONG_PRESS_MS) 우클릭처럼 회수한다. 회수할 것이 없으면 손을 뗄 때 누르기로 친다. */
  private updatePress(time: number) {
    const press = this.press;
    if (!press || press.checked || time - press.at < LONG_PRESS_MS) return;
    press.checked = true;
    const { pointer } = press;
    if (!pointer.isDown || Math.hypot(pointer.x - press.x, pointer.y - press.y) > PRESS_SLOP_PX || !this.canAct) return;
    this.pointAt(press.wx, press.wy);
    const target = this.hoveredCollect() ?? this.reachableDecor() ?? this.reachableFloor();
    if (!target) return;
    this.press = null;
    void this.collectBlock();
  }

  /**
   * 휴대폰에서 화면을 눌렀다 뗐다(맵 좌표 wx, wy). 차례로 본다:
   * 메모장을 들고 내 칸 → 메모 쓰기, 작업장의 자원 → 옆으로 가서 일하기, 손 닿는 칸에 든 블록 놓기·농장 심기·거두기,
   * 그 밖에는 그 칸까지 걷는다(낮은 벽 바로 너머 칸이면 넘어 뛴다).
   */
  private tap(wx: number, wy: number) {
    this.restTrail();
    this.doorGoal = null;
    this.npcGoal = null;
    this.seatGoal = null;
    this.treeGoal = false;
    this.fuelGoal = false;
    this.dropChase();
    this.sameWalk = this.walksOn(wx, wy);
    if (!this.sameWalk && this.tapMark(wx, wy, true)) return;
    // 모험 맵: 몬스터를 누르면 그 옆 칸까지 걸어가 싸운다(기획 19장 3번). 누른 자리로 본다.
    if (this.clickMonster(wx, wy)) return;
    // NPC를 누르면 말을 건다(범위 밖이면 범위 안까지 걸어가서). 블록 놓기보다 먼저다.
    if (this.clickNpc(wx, wy)) return;
    if (this.orchard?.click(this.me.tile, wx, wy)) return;
    if (this.clickRanch(wx, wy)) return;
    if (this.tapMob(wx, wy)) return;
    if (this.tapWalkDoor(wx, wy, true)) return;
    if (this.eventRoom) {
      const g = this.groundAtPoint(wx, wy);
      if (this.eventRoom.tap({ x: Math.floor(g.gx), y: Math.floor(g.gy) }, wx, wy)) return;
    }
    const g = this.groundAtPoint(wx, wy);
    const goal = { x: Math.floor(g.gx), y: Math.floor(g.gy) };
    // 문이나 길 끝에 펫이 서 있어도 나가는 쪽이 먼저 눌린다. 야영지의 돌문 안쪽도 같다.
    const leaves = this.walkDoors.some((d) => this.onDoor(d, wx, wy)) || this.plays.onGate(wx, wy) || this.world.portalAt(goal.x, goal.y) !== undefined;
    if (!leaves && this.clickPet(wx, wy)) return;
    if (this.clickFriend(wx, wy)) return;
    if (this.tapRoomSwitch(wx, wy)) return;
    this.advPending = null;
    // 메모장을 들고 내 칸을 누르면 메모를 쓴다.
    if (this.inventory.memoSelected && goal.x === this.me.tile.x && goal.y === this.me.tile.y) {
      this.writeMemo();
      return;
    }
    const spot = this.tappedSpot(wx, wy, goal);
    // 직접 하는 낚시의 물 칸을 눌렀으면 그쪽이 먼저다(자원 칸 자체를 누른 것은 예전 일, game/fishing.ts).
    if (this.mine.tap(goal, wx, wy)) return;
    if (!(spot && spot.x === goal.x && spot.y === goal.y) && this.fishing.tap(goal)) return;
    if (spot) {
      this.workAt(spot);
      return;
    }
    if (this.plays.tapWide(goal, wx, wy)) return;
    if (this.transit.tap(goal, wx, wy)) return;
    if (this.sights.tap(goal, wx, wy)) return;
    if (this.barnGap.tap(wx, wy)) return;
    if (this.plays.tap(goal, wx, wy)) return;
    if (this.tapUse(wx, wy)) return;
    // 맞닿은 칸의 쓸 수 있는 가구를 누르면 쓴다(room-rules.md 2절 휴대폰).
    if (this.seated) {
      this.standUp();
      return;
    }
    if (inReach(this.me.tile, goal) && this.useFurniture(goal)) return;
    // 캠프파이어 맵: 불(화덕)을 누르면 고리 칸까지 걸어가서 장작 넣기(기획 4 "휴대폰은 불을 누름")
    if (this.mapId === 'campfire' && goal.x >= 22 && goal.x <= 24 && goal.y >= 22 && goal.y <= 24) {
      this.goFuel();
      return;
    }
    // 요리 설비(주방 화구·오븐·조리대, 캠프파이어 석쇠): 맞닿은 칸에 서서 설비를 누르면 요리 창
    if (this.cookKey(goal)) return;
    this.workGoal = null;
    if (this.tapWalkDoor(wx, wy) || this.tapRing(wx, wy, true)) return;
    if (this.tapJump(goal)) return;
    // 손이 닿지 않는 앉을 자리를 눌렀으면 옆 칸까지 걸어가서 앉는다.
    if (propSeatAt(this.mapId, goal.x, goal.y) || (isTower(this.mapId) && this.usableAt(goal)?.kind === 'seat')) this.seatGoal = goal;
    if (this.pulling && !this.seatGoal && !this.walksTo(goal)) return;
    this.walkFloor(goal, wx, wy);
  }

  /** 바닥을 눌렀다: 그 칸으로 걷는다. 걸음을 이어 가던 것이면 포탈 칸이어도 그 앞에서 멈춘다 */
  private walkFloor(goal: Tile, wx: number, wy: number) {
    this.walkTo((this.sameWalk && this.world.crossingAt(goal.x, goal.y)?.landing) || goal);
    this.floorTap = { ...this.screenAt(wx, wy), at: this.time.now };
  }

  /** 바닥을 눌러 걷기 시작한 화면 자리와 때, 마지막으로 걷던 때, 이번 누르기가 그 걸음을 이어 가는 것인지 */
  private floorTap?: { x: number; y: number; at: number };
  private movedAt = 0;
  private sameWalk = false;

  private screenAt(wx: number, wy: number) {
    const { worldView, zoom } = this.cameras.main;
    return { x: (wx - worldView.x) * zoom, y: (wy - worldView.y) * zoom };
  }

  /** 걷는 중이나 막 멈춘 때에 같은 자리를 거듭 눌렀다. 화면이 따라 움직여 문이나 고리가 손가락 밑으로 들어와도 그리로 나가지 않고 바닥으로 본다 */
  private walksOn(wx: number, wy: number) {
    const last = this.floorTap;
    this.floorTap = undefined;
    if (!last || this.time.now - Math.max(last.at, this.movedAt) > SAME_TAP_MS) return false;
    const at = this.screenAt(wx, wy);
    return Math.hypot(at.x - last.x, at.y - last.y) < SAME_SPOT_PX;
  }

  /** 당기기에서 짧게 눌러 걸어가는 칸: 문과 포탈, 우편함, 떨어진 물건. 빈 땅은 당겨서 가고, 길 끝은 고리와 이름만 누른다(tapRing). */
  private walksTo({ x, y }: Tile) {
    const portal = this.world.portalAt(x, y);
    return (portal !== undefined && !portal.edge) || this.away.isMailbox({ x, y }) || this.drops.at(x, y).length > 0;
  }

  /** 누른 칸에 든 것을 쓴다: 농장 칸이면 심기·거두기(좌클릭과 같음), 블록을 들었으면 손 닿는 칸에 놓기. 한 일이 있으면 true */
  private tapUse(wx: number, wy: number) {
    this.pointAt(wx, wy);
    const stack = this.inventory.selectedStack;
    let used = this.farmClick();
    if (!used && stack && isBlockItem(stack.id) && this.placementSpot(placedBlock(stack.id))) {
      this.placeBlock();
      used = true;
    }
    this.hoveredBlock = this.hoveredGround = this.hoveredWall = this.hoveredCeil = this.hoveredDecor = null;
    return used;
  }

  /**
   * 맵 좌표 (wx, wy)에 보이는 땅 자리(칸 좌표, 소수). 언덕 맵은 높은 단부터 견줘 그 점에 처음 닿는 땅을 고른다(절벽 면을 누르면 그 위 칸).
   */
  private groundAtPoint(wx: number, wy: number) {
    const { hill } = this.world.map;
    if (hill) {
      for (let h = MAX_LEVEL * BLOCK_HEIGHT; h > 0; h -= 2) {
        const g = worldToGrid(wx, wy + h);
        if (hill.groundAt(g.gx, g.gy) >= h) return g;
      }
    }
    return worldToGrid(wx, wy);
  }

  /** 맵 좌표 (wx, wy)가 가리키는 블록과 빈 바닥 칸을 hoveredBlock·hoveredGround에 넣는다(마우스의 updateHover와 같은 셈, 그리지 않음). */
  private pointAt(wx: number, wy: number) {
    const g = this.groundAtPoint(wx, wy);
    const x = Math.floor(g.gx);
    const y = Math.floor(g.gy);
    // 벽지·벽걸이를 들었으면 벽면을 먼저 본다(벽 앞 큰 가구에 가려도 벽에 붙인다).
    const held = this.inventory.selectedStack?.id;
    this.hoveredCeil = this.ceilAtPoint(wx, wy);
    const wall = WALL_DECOR_MAPS.has(this.mapId) ? wallAtPoint(this.mapId, wx, wy) : null;
    if (wall && held && isBlockItem(held) && isWallDecor(held)) {
      this.hoveredWall = wall;
      this.hoveredBlock = this.hoveredGround = this.hoveredDecor = null;
      return;
    }
    // 블록은 뒤쪽 칸을 가리므로 화면 앞쪽 칸부터 확인한다. 높이 쌓은 블록은 몇 칸 뒤까지 가린다.
    // 큰 가구가 덮은 칸도 그 가구 윗면 높이로 본다(덮은 칸에 소품을 올리거나 가구를 회수).
    // 화면 앞쪽은 보기 칸 +x·+y 쪽이다(화면 회전, 회전 0이면 월드 칸 그대로).
    let hit: Tile | null = null;
    // 언덕 맵은 높은 땅에 놓인 것이 그만큼 더 뒤까지 가리고, 앞의 높은 땅에 가려진 것은 가리킬 수 없다.
    const { hill } = this.world.map;
    const flat = hill ? worldToGrid(wx, wy) : g;
    const v = viewCell(Math.floor(flat.gx), Math.floor(flat.gy));
    const order = hill ? viewOrder(x, y) : -Infinity;
    for (let k = MAX_STACK + (hill ? MAX_LEVEL + 1 : 0); k >= 0 && !hit; k--) {
      for (const [px, py] of [
        [v.x + k + 1, v.y + k + 1],
        [v.x + k + 1, v.y + k],
        [v.x + k, v.y + k + 1],
        [v.x + k, v.y + k],
      ]) {
        const { x: cx, y: cy } = worldCell(px, py);
        if (viewOrder(cx, cy) >= order && this.world.isOccupied(cx, cy) && !wallCellAt(this.mapId, cx, cy) && this.hitsCube(cx, cy, wx, wy)) {
          hit = { x: cx, y: cy };
          break;
        }
      }
    }
    this.hoveredBlock = hit;
    this.hoveredWall = !hit && wall ? wall : null;
    // 시작마을 지울 수 있는 장식(2026-12-13): 블록·벽을 가리키지 않았으면 그림이 덮은 장식. 바닥 칸은 그대로 둔다(그 칸에 놓을 수 있으면 놓기가 먼저).
    this.hoveredDecor = !hit && !this.hoveredWall ? this.decorAtPoint(wx, wy) : null;
    this.hoveredGround = !hit && !this.hoveredWall && this.world.inBounds(x, y) ? { x, y } : null;
  }

  /**
   * 작업장에서 누른 자원 칸. 그림의 불투명한 픽셀을 눌렀거나(나무 꼭대기처럼 칸 위로 솟은 곳도) 자원 칸이나 바로 옆 칸을 누르면 그 자원이다.
   * 그림이 겹치면 앞(깊이가 큰) 것을 고른다.
   */
  private tappedSpot(wx: number, wy: number, tile: Tile): Tile | null {
    if (!MAPS[this.mapId].work) return null;
    let best: { spot: Tile; depth: number } | null = null;
    for (const spot of this.world.map.spots) {
      const image = this.spotImages.get(`${spot.x},${spot.y}`);
      if (!image || (best && image.depth <= best.depth)) continue;
      const px = Math.floor(wx - (image.x - image.displayOriginX));
      const py = Math.floor(wy - (image.y - image.displayOriginY));
      if (opaqueAt(image.frame, px, py)) best = { spot, depth: image.depth };
    }
    if (best) return best.spot;
    const near = this.world.map.spots.filter((spot) => inReach(tile, spot));
    near.sort((a, b) => Math.hypot(a.x - tile.x, a.y - tile.y) - Math.hypot(b.x - tile.x, b.y - tile.y));
    return near[0] ?? null;
  }

  /** 휴대폰에서 자원을 눌렀다: 손이 닿으면 바로 일하고, 아니면 옆으로 걸어가서 일한다(reachWork). 그 자원을 이미 하고 있으면 그대로 둔다. */
  private workAt(spot: Tile) {
    if (this.workSpot && this.workSpot.x === spot.x && this.workSpot.y === spot.y) return;
    if (!this.me.moving && inReach(this.me.tile, spot)) {
      this.clearRoute();
      this.workGoal = null;
      this.startWork(spot);
      return;
    }
    this.walkTo(spot);
    this.workGoal = spot;
  }

  /** 작업장에서 물건을 놓을 수 없는 칸을 왼쪽으로 눌렀다: 휴대폰처럼 자원을 누르면 가서 일하고, 빈 바닥이면 그리로 걷는다 */
  private clickWorkGround(wx: number, wy: number) {
    if (!MAPS[this.mapId].work) return false;
    const g = this.groundAtPoint(wx, wy);
    const goal = { x: Math.floor(g.gx), y: Math.floor(g.gy) };
    const spot = this.tappedSpot(wx, wy, goal);
    if (!(spot && spot.x === goal.x && spot.y === goal.y) && this.fishing.tap(goal)) return true;
    if (this.seated) this.standUp();
    if (spot) this.workAt(spot);
    else {
      this.workGoal = null;
      this.walkTo(goal);
    }
    return true;
  }

  /** 자원을 눌러 걸어가다 멈췄다. 손이 닿으면 일을 시작하고, 길이 막혀 닿지 못했으면 알린다. */
  private reachWork() {
    const spot = this.workGoal!;
    this.workGoal = null;
    if (inReach(this.me.tile, spot)) this.startWork(spot);
    else this.hud.toast('손이 안 닿습니다', '자원 바로 옆에 붙어야 합니다');
  }

  /** 누른 곳 가까이에 맞을 수 있는 상대(다른 플레이어, 던전은 몬스터)가 있는지 본다. 몸통을 눌러도 되도록 총알 높이만큼 내려서 잰다. 빛 밖에 숨은 사람은 치지 않는다. */
  private tappedTarget(wx: number, wy: number) {
    return this.targetPoint(wx, wy) !== null;
  }

  /** 맵 좌표 (wx, wy)에 보이는 상대가 있으면 그 상대가 선 높이에서 잰 조준 자리(칸 좌표, 소수). 여럿이면 가장 가까운 상대, 없으면 null */
  private targetPoint(wx: number, wy: number) {
    const myId = this.session.profile.id;
    let best: { gx: number; gy: number } | null = null;
    let near = TAP_TARGET_TILES;
    for (const { id, x, y } of this.bulletTargets()) {
      if (id === myId || this.others.get(id)?.isHidden) continue;
      const at = worldToGrid(wx, wy + BULLET_HEIGHT + this.world.groundLift(Math.floor(x), Math.floor(y)));
      const away = Math.hypot(x - at.gx, y - at.gy);
      if (away > near) continue;
      near = away;
      best = at;
    }
    return best;
  }

  /**
   * 마우스가 가리킨 (wx, wy)로 쏠 때의 조준 자리(칸 좌표, 소수). 총알이 떠서 날아가므로 그 높이(BULLET_HEIGHT와 쏘는 사람의 높이 lift)만큼 내려서 잰다.
   * 언덕 맵에서 쏘는 사람과 높이가 다른 곳을 가리키면 그곳의 높이로 잰다(2026-12-19: 높은 곳에서 아래 사람을 겨누면 높이 차이만큼 옆으로 나갔음).
   */
  private aimPoint(wx: number, wy: number, lift: number) {
    const level = worldToGrid(wx, wy + BULLET_HEIGHT + lift);
    const { hill } = this.world.map;
    if (!hill) return level;
    const target = this.targetPoint(wx, wy);
    if (target) return target;
    return Math.abs(hill.groundAt(level.gx, level.gy) - lift) < BLOCK_HEIGHT / 2 ? level : this.groundAtPoint(wx, wy + BULLET_HEIGHT);
  }

  /**
   * 휴대폰에서 낮은 벽 바로 너머 칸(두 칸 앞)을 눌렀는데 걸어서는 못 가면 Space처럼 넘어 뛴다. 뛰었으면 true.
   * 걸어갈 길이 있으면 걷는다(벽을 돌아가는 길이 있어도 뛰지 않는다).
   */
  private tapJump(goal: Tile) {
    if (this.me.moving || this.me.jumping) return false;
    const from = this.me.tile;
    // 당기기에서는 짧게 눌러 걷지 않으므로 바로 앞의 벽을 눌러도 넘고, 돌아가는 길이 있는지 보지 않는다.
    const pulling = this.pulling;
    if (pulling && Math.max(Math.abs(goal.x - from.x), Math.abs(goal.y - from.y)) === 1) goal = { x: 2 * goal.x - from.x, y: 2 * goal.y - from.y };
    const dx = goal.x - from.x;
    const dy = goal.y - from.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== JUMP_TILES || (dx % JUMP_TILES) || (dy % JUMP_TILES)) return false;
    const dir = { dx: dx / JUMP_TILES, dy: dy / JUMP_TILES };
    if (this.world.isWalkable(from.x + dir.dx, from.y + dir.dy)) return false;
    const landing = this.jumpLanding(from, dir);
    if (landing.x !== goal.x || landing.y !== goal.y) return false;
    if (!pulling) {
      const path = findPath(this.world, from, goal, undefined, undefined, true);
      const last = path[path.length - 1];
      if (last && last.x === goal.x && last.y === goal.y) return false;
    }
    this.jump(dir);
    return true;
  }

  /** 모험 맵에서 몬스터(그림이나 칸)를 눌렀으면 그쪽으로 가 싸운다. 눌렀으면 true. */
  private clickMonster(wx?: number, wy?: number) {
    if (!this.advField || !this.canAct) return false;
    // 휴대폰은 손가락을 댄 자리(wx, wy), 마우스는 지금 가리키는 자리
    const w = wx === undefined || wy === undefined ? this.pointerWorld() : { x: wx, y: wy };
    const g = worldToGrid(w.x, w.y);
    const m = this.advField.monsterAtPoint(w.x, w.y) ?? this.advField.monsterAt({ x: Math.floor(g.gx), y: Math.floor(g.gy) });
    if (!m) return false;
    this.approachMonster(m);
    return true;
  }

  /** 몬스터를 눌렀다: 옆 칸이면 바로, 아니면 가장 가까운 옆 칸까지 걸어가 닿으면 싸운다(기획 19장 3번). */
  private approachMonster(m: FieldMonster) {
    this.clearRoute();
    this.advPending = null;
    const me = this.me.tile;
    if (Math.max(Math.abs(m.x - me.x), Math.abs(m.y - me.y)) === 1) {
      this.bumpMonster(m);
      return;
    }
    let best: Tile[] | null = null;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const t = { x: m.x + dx, y: m.y + dy };
        if (!this.world.isWalkable(t.x, t.y)) continue;
        const path = findPath(this.world, me, t, undefined, undefined, true);
        if (path.length && (!best || path.length < best.length)) best = path;
      }
    }
    if (!best) return;
    this.route = best;
    this.routeGoal = best[best.length - 1];
    this.drawRouteMarker();
    this.advPending = m;
  }

  /** 몬스터 쪽을 보고 부딪힌다(싸울 수 있으면 싸움). */
  private bumpMonster(m: Tile) {
    const me = this.me.tile;
    this.me.face(Math.sign(m.x - me.x), Math.sign(m.y - me.y));
    this.advField?.bump(m);
  }

  /** again은 가던 곳까지 길만 다시 찾는 것 */
  private walkTo(to: Tile, again = false) {
    // 걸어서 이어지지 않는 건너편이면 길을 내주는 쪽(오가는 발판)으로 먼저 간다.
    if (!again) {
      this.journeyGoal = undefined;
      this.storyWalk = false;
      this.mobGoal = null;
    }
    const goal = (this.road && isRunMap(this.mapId) && this.road.via(to)) || to;
    // 평원에서는 몬스터 곁을 되도록 돌아간다(그 몬스터를 눌렀으면 그대로 간다).
    const { trip } = this;
    // 마을 우편함 앞 칸은 밟으면 창이 열린다: 그 칸을 누른 것이 아니면 비켜 간다.
    const post = this.mapId === DEFAULT_MAP && !this.away.isMailbox(goal) ? (x: number, y: number) => this.away.isMailbox({ x, y }) : undefined;
    const path = findPath(this.world, this.me.tile, goal, post, trip ? (x, y) => (trip.crowded(x, y) ? MOB_DETOUR : 0) : undefined, true);
    this.route = path;
    this.routeGoal = path.length ? path[path.length - 1] : null;
    this.drawRouteMarker();
  }

  /** 잿빛으로 물든 사람(RunHost.ash). 다 돌아온 뒤에 비운다 */
  private readonly ashen = new Set<Avatar>();
  /** 살금살금 걷는 만큼(RunHost.tread) */
  private treadSlow = 1;
  /** 정한 길로 한 칸 걷는다. 그사이 블록이나 다른 사람이 길을 막았으면 다시 찾는다. */
  private followRoute() {
    if (this.trip) this.dodgeMobs(this.trip);
    if (!this.route.length) return;
    const from = this.me.tile;
    const next = this.route[0];
    const dx = next.x - from.x;
    const dy = next.y - from.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== 1 || !this.world.canWalk(from, dx, dy)) {
      const goal = this.routeGoal;
      this.clearRoute();
      if (goal && (goal.x !== from.x || goal.y !== from.y)) this.walkTo(goal, true);
      return;
    }
    this.route.shift();
    this.lastDir = { dx, dy };
    // 휴대폰(손가락 화면, ui/touch.ts TOUCH)에서 눌러 가는 길은 늘 달린다(2026-12-06 사용자 "모바일에서는 언제나 마우스클릭해서 이동하는것은
    // shift 즉 달리기를 이동하도록 한다"). PC는 예전처럼 걷는다(Shift 달리기는 키보드 이동만).
    const run = TOUCH;
    const cycling = this.me.cycling;
    this.moveTo(next, (STEP_MS * this.treadSlow * Math.hypot(dx, dy)) / (cycling ? this.riverPlay.speed : run ? RUN_SPEED : 1), run && !cycling ? 'run' : 'walk');
    this.me.face(dx, dy);
    this.walk = { from, dir: { dx, dy } };
    if (!this.route.length) this.clearRoute();
  }

  /** 눌러서 따라가는 몬스터가 지금 있는 칸 */
  private mobGoal: (() => Tile | undefined) | null = null;

  /** 평원의 몬스터를 눌렀다: 그 몬스터에게 걸어간다(당기기에서도 같다) */
  /** 갈림길의 문과 무리(마우스): 놓기와 공격보다 먼저 받는다 */
  private clickDoor(wx: number, wy: number) {
    if (!isRunMap(this.mapId)) return false;
    const stand = this.road?.doorAt(wx, wy);
    if (!stand) return this.tapMob(wx, wy);
    this.walkTo(stand);
    return true;
  }

  private tapMob(wx: number, wy: number) {
    const goal = this.trip?.mobAt(wx, wy);
    const at = goal?.();
    if (!goal || !at) return false;
    this.advPending = null;
    this.workGoal = null;
    this.walkTo(at);
    this.mobGoal = goal;
    this.chased = { at, from: this.me.tile };
    return true;
  }

  /** 마지막으로 길을 찾은 몬스터의 칸과 그때 내가 선 칸 */
  private chased?: { at: Tile; from: Tile };

  /** 누른 몬스터의 칸에 다 왔는데 아직 닿지 않았다: 닿을 때까지 따라간다. 몬스터나 내가 칸을 옮겼을 때만 길을 찾는다 */
  private chaseMob() {
    const at = this.trip?.chasing ? this.mobGoal?.() : undefined;
    if (!at) return this.dropChase();
    const same = (a: Tile, b: Tile) => a.x === b.x && a.y === b.y;
    const from = this.me.tile;
    if (this.chased && same(this.chased.at, at) && same(this.chased.from, from)) return;
    this.chased = { at, from };
    if (same(at, from)) return;
    this.walkTo(at, true);
    // 그 칸까지 갈 수 없는 것을 따라 물가나 벽 앞을 오가지 않는다
    if (this.routeGoal && !same(this.routeGoal, at)) this.dropChase();
  }

  /** 누른 몬스터를 따라가던 것을 그만둔다 */
  private dropChase() {
    if (!this.mobGoal) return;
    this.mobGoal = null;
    this.clearRoute();
  }

  /** 걸어가는 동안 몬스터가 움직였다: 따라가는 몬스터면 그 칸으로, 아니면 앞이 막힐 때 길을 다시 찾는다. 한 걸음에 한 번만 본다. */
  private dodgeMobs(plain: PlainTrip | RunTrip) {
    const goal = this.routeGoal;
    if (!goal) return;
    if (this.mobGoal) {
      const at = this.mobGoal();
      if (!at) this.dropChase();
      else if (at.x !== goal.x || at.y !== goal.y) {
        this.chased = { at, from: this.me.tile };
        this.walkTo(at, true);
      }
      return;
    }
    if (this.route.slice(0, 3).some(({ x, y }) => plain.crowded(x, y))) this.walkTo(goal, true);
  }

  private clearRoute() {
    this.route = [];
    this.routeGoal = null;
    this.routeMarker?.clear();
  }

  /** 걸어갈 곳을 노란 마름모로 표시한다. */
  private drawRouteMarker() {
    this.routeMarker.clear();
    if (!this.routeGoal) return;
    const { x, y } = this.routeGoal;
    const pts = this.tilePoints(x, y);
    keepDepth(this.routeMarker, this.markDepth(x, y));
    this.routeMarker.lineStyle(1, 0xffe14d, 0.95).beginPath();
    this.routeMarker.moveTo(pts[0].x, pts[0].y);
    for (const p of pts.slice(1)) this.routeMarker.lineTo(p.x, p.y);
    this.routeMarker.closePath().strokePath();
  }

  /** 칸 이동을 막 시작했다면 새로 누른 방향으로 바로 튼다. 다음 칸까지 기다리지 않아도 된다. */
  private steer() {
    if (!this.walk || this.me.progress > TURN_WINDOW || this.me.hopping || !this.canAct) return;
    const dir = this.keys.takeDirection();
    if (!dir) return;
    this.restTrail();
    this.dropChase();
    if (dir.dx === this.walk.dir.dx && dir.dy === this.walk.dir.dy) return;
    this.storyWalk = false;
    this.clearRoute();
    this.beginStep(this.walk.from, dir);
  }

  private beginStep(from: Tile, dir: Dir) {
    this.lastDir = dir;
    // 모험 맵 몬스터 칸 쪽이면 걷거나 옆으로 미끄러지지 않고 부딪힌다(서 있을 때만, 기획 19장 3번).
    if (this.world.isMonsterTile(from.x + dir.dx, from.y + dir.dy)) {
      if (!this.me.moving) this.bumpMonster({ x: from.x + dir.dx, y: from.y + dir.dy });
      return;
    }
    const canGo = ({ dx, dy }: Dir) => this.world.canWalk(from, dx, dy);
    // 비탈·계단 앞이나 위에서 화면 방향(대각선)으로 걸으면 오르내리는 쪽으로 먼저 간다.
    const along = this.world.map.hill?.alongSlope(from.x, from.y, dir.dx, dir.dy);
    const step = canGo(dir) ? dir : along && canGo(along) ? along : slideOptions(dir).find(canGo);
    if (!step) {
      this.me.face(dir.dx, dir.dy);
      return;
    }
    const cycling = this.me.cycling;
    const running = this.keys.running && !cycling;
    const ms = (STEP_MS * this.treadSlow * Math.hypot(step.dx, step.dy)) / (cycling ? this.riverPlay.speed : running ? RUN_SPEED : 1);
    this.moveTo({ x: from.x + step.dx, y: from.y + step.dy }, ms, running ? 'run' : 'walk');
    this.me.face(step.dx, step.dy);
    this.walk = { from, dir };
  }

  /** 걸음을 막 뗀 참이면 출발한 칸을 기준으로 삼아, 어디서 써도 점프 거리가 같게 한다. */
  private get actionStart() {
    const justLeft = this.walk && this.me.moving && this.me.progress < TURN_WINDOW;
    return justLeft ? this.walk!.from : this.me.tile;
  }

  /** 방향을 누르고 Space를 누르면 벽 하나를 넘을 수 있다. 벽 앞에서는 방향 없이 눌러도 넘는다. toward는 휴대폰에서 벽 너머를 눌렀을 때의 방향이다. */
  private jump(toward?: Dir) {
    this.clearRoute();
    this.workGoal = null;
    const from = this.actionStart;
    const ahead = { x: from.x + this.lastDir.dx, y: from.y + this.lastDir.dy };
    const facingWall = this.world.inBounds(ahead.x, ahead.y) && !this.world.isWalkable(ahead.x, ahead.y);
    const dir = toward ?? this.keys.takeDirection() ?? (facingWall ? this.lastDir : null);

    this.moveTo(dir ? this.jumpLanding(from, dir) : from, JUMP_MS, 'jump');
    if (dir) {
      this.lastDir = dir;
      this.me.face(dir.dx, dir.dy);
    }
    this.walk = null;
  }

  /**
   * 벽 너머에 설 곳이 있으면 거기로, 없으면 바로 앞이나 제자리로 내린다. 두 개 이상 쌓은 블록과 건물 안 벽은 못 넘는다.
   * 농장 울타리도 못 넘는다(2026-11-16 사용자 "막음"): 넘는 걸음이 있으면 그 너머에 내리지 않는다(farm-decor.md 2-3의 4번).
   * 언덕 맵은 출발·사이·내릴 칸이 모두 같은 단의 평평한 칸일 때만 앞으로 뛴다. 비탈·계단 위와 절벽 앞에서는 제자리에서 뛴다.
   */
  private jumpLanding(from: Tile, { dx, dy }: Dir): Tile {
    const near = { x: from.x + dx, y: from.y + dy };
    const far = { x: from.x + dx * JUMP_TILES, y: from.y + dy * JUMP_TILES };
    // 광산에서는 바위와 벽을 뛰어넘지 못한다(길을 파며 가는 곳, game/mine.ts).
    if (this.mapId === 'mine' && !this.world.isWalkable(near.x, near.y)) return from;
    const toNear = !this.world.crossesFence(from, near) && this.world.sameGround(from, near);
    if (toNear && this.world.sameGround(near, far) && !this.world.crossesFence(near, far) && !this.world.blocksJump(near.x, near.y) && this.world.isWalkable(far.x, far.y)) return far;
    return toNear && this.world.isWalkable(near.x, near.y) ? near : from;
  }

  private moveTo(to: Tile, ms: number, motion: Motion = 'walk') {
    // 한 단 턱을 넘는 걸음만 조금 길다.
    if (motion !== 'jump' && this.world.isLedge(this.me.tile, to)) ms *= HOP_SLOW;
    this.stopWork();
    if (motion === 'jump') sound.play('jump');
    else if (!this.me.cycling) this.footstep(this.session.profile.id, to, true);
    if (motion === 'jump') this.me.jumpTo(to, ms);
    else if (motion === 'run') this.me.runTo(to, ms);
    else this.me.stepTo(to, ms);
    this.session.sendMove(to.x, to.y, ms, motion);
    this.session.saveLater(to);
    this.drawRange();
    this.advField?.step(to);
  }

  /** 솟는 바람을 탄다. 자리는 떠나는 순간 내릴 칸으로 적어, 도중에 끊겨도 허공에 서지 않는다. */
  private glideTo(to: Tile, ms: number, flat = false, leap = false, drift = false, slip = false) {
    this.stopWork();
    this.walk = null;
    this.me.glideTo(to, ms, flat, leap, drift, slip);
    this.session.sendMove(to.x, to.y, ms, 'glide');
    this.session.saveLater(to);
    // 징검돌과 얼음판은 잇달아 지나므로 저장을 몰아 한다.
    if (!leap && !slip) void this.session.flush();
    this.drawRange();
  }

  /** 엘리베이터 안에서 층을 골랐을 때: 그 층에서 문이 열린다. */
  rideElevator(to: TowerId) {
    this.elevator.close();
    this.elevatorFloor = to;
    this.travel(to);
  }

  /** 노동청 창에서 작업장을 골랐을 때 */
  goToWork(place: WorkId) {
    this.office.close();
    this.travel(place);
  }

  goToDungeon(dungeon: DungeonId) {
    this.dungeonWindow.close();
    this.travel(dungeon);
  }

  get currentMap(): MapId {
    return this.mapId;
  }

  /** 깬 지역에서 막 시작해 나눌 포인트가 남은 판의 레벨(필드에 서면 한 번 쓰고 비움) */
  private advStartPoints: string | null = null;

  /**
   * 모험 창 [들어가기]·[이어 하기](2026-11-18 모험 손보기): 판을 열고(판 중이면 그대로) 그 판이 있는 맵 입구로 간다.
   * 새 판은 입구 맵(adv_gate)에서, zone을 주면 그 깬 지역 첫 맵에서 시작한다(2026-12-24). 맵 자료와 Infernus 그림을 같이 읽는다(처음 한 번).
   */
  async enterAdventure(zone?: string) {
    if (this.traveling || this.advBusy) return;
    this.advBusy = true;
    try {
      const [view] = await Promise.all([zone ? adventureStartAt(zone) : adventureStart(), loadAdventureMaps().catch(() => null)]);
      if (typeof view === 'string') {
        this.hud.toast('들어가지 못했습니다', failText(view));
        return;
      }
      this.adventure.set(view);
      const map = view.runMap && isMapId(view.runMap) && isAdventure(view.runMap) ? view.runMap : ADVENTURE_GATE_MAP;
      // 이어 하는 판이 새 지역에 있으면 그 몬스터 그림도 먼저 읽는다.
      await loadAdventureMaps(map).catch(() => null);
      if (!adventureMapsReady(map)) {
        this.hud.toast('들어가지 못했습니다', '모험 맵을 읽지 못했습니다. 잠시 후 다시 해 주세요.');
        return;
      }
      this.adventureWindow.close();
      // 깬 지역에서 시작해 받은 포인트가 남으면(저절로 나누기를 끈 사람) 필드에 선 뒤 레벨 업 창으로 나누게 한다.
      this.advStartPoints = zone && view.wins === 0 && view.losses === 0 && Number(view.points) >= 8 ? view.level : null;
      this.travel(map);
    } finally {
      this.advBusy = false;
    }
  }

  /** 모험 맵 포탈을 탔을 때: 서버에 이 판의 맵을 남기고(앞으로만, adventure_move) 그 맵 입구로 간다. BP는 쓰지 않는다. */
  private async goAdventureMap(to: AdventureMapId) {
    if (this.advBusy) return;
    this.advBusy = true;
    this.clearRoute();
    // 그 맵의 바닥·꾸밈 아틀라스와 새 지역 몬스터 그림을 먼저 받는다(2026-11-20). 못 읽으면 서버 판 맵을 옮기지 않는다
    // (아틀라스가 있어야 미로 벽 같은 막는 칸을 셀 수 있음).
    const ready = await loadAdventureMaps(to)
      .then(() => adventureMapsReady(to))
      .catch(() => false);
    if (!ready) {
      this.advBusy = false;
      this.hud.toast('갈 수 없습니다', '모험 맵을 읽지 못했습니다. 잠시 후 다시 해 주세요.');
      return;
    }
    const view = await adventureMove(to);
    this.advBusy = false;
    if (typeof view === 'string') {
      this.hud.toast('갈 수 없습니다', failText(view));
      return;
    }
    this.adventure.set(view);
    this.travel(to);
  }

  /**
   * 모험 맵에 들어왔다: 서버 값을 읽고(없으면) 띠 글씨와 조우 게이지를 띄운다.
   * 판이 없는데 모험 맵에 있으면(판이 끝난 뒤 새로고침) 시작마을로, 판이 다른 맵에 있으면 그 맵 입구로 보낸다.
   */
  private async startAdventureField(id: AdventureMapId) {
    const pending = this.adventure.view ? null : await this.adventure.refresh();
    // 맵을 올린 뒤 travel이 나를 들어온 칸으로 옮기므로, 한 번 기다린 다음 그 칸에서 시작한다.
    await Promise.resolve();
    const view = this.adventure.view;
    if (this.mapId !== id || this.advField || !view) return;
    if (!view.inRun) {
      if (pending && typeof pending !== 'string') this.showAdventureResult(pending);
      else this.travel(DEFAULT_MAP);
      return;
    }
    if (view.runMap && view.runMap !== id && isMapId(view.runMap) && isAdventure(view.runMap)) {
      const runMap = view.runMap;
      await loadAdventureMaps(runMap).catch(() => null);
      if (this.mapId === id && !this.advField) this.travel(runMap);
      return;
    }
    const data = advMap(id);
    // 맵 자료나 그 맵 아틀라스·몬스터 그림을 못 읽었으면(새로고침 때 읽기 실패) 시작마을로 보낸다. 판은 서버에 남아 다시 들어가면 이어 한다.
    if (!data || !adventureMapsReady(id)) {
      this.travel(DEFAULT_MAP);
      return;
    }
    void loadAdventureArt();
    const zone = this.adventure.zoneOfMap(id) ?? null;
    // 몬스터 이름표는 밤 덮개 바로 아래(나무에 가리지 않게) 둔다.
    this.advField = new AdventureField(this, document.getElementById('hud')!, this.adventure, { id, data, zone }, DEPTH_DAYLIGHT - 1, {
      fight: (monster) => zone && void this.adventureFight(zone.id, monster),
      canFight: () => this.canAct,
      reset: () => this.time.delayedCall(RESET_DELAY_MS, () => this.resetToEntry()),
      leave: () => this.askReturn(),
      // 전투 뒤(runQuiet)면 배경이 걷힌 뒤 금화가 오른다.
      goldDelay: () => (this.runQuiet ? LEAVE_MS : null),
    });
    // 몬스터 칸은 막는다(걷기·점프·길찾기, 부딪히면 싸움).
    this.world.setMonsterTiles(this.advField.monsters);
    this.advField.enter(this.me.tile);
    this.syncAdventurePortals();
    // 전투 중에 새로고침했다면 그 판의 결과가 여기서 한 번 온다.
    if (pending && typeof pending !== 'string') this.showAdventureResult(pending);
    const started = this.advStartPoints;
    this.advStartPoints = null;
    if (started && started === view.level) this.advField.openLevelUp('1', view.level, view.points);
  }

  /** 얽힌 숲 되돌림 칸(기획 11장): 밟으면 미로 입구로 옮긴다(같은 맵 안, 맵을 다시 올리지 않음). */
  private resetToEntry() {
    if (!isAdventure(this.mapId) || this.traveling) return;
    const tile = advEntry(this.mapId);
    this.clearRoute();
    this.keys.releaseDirections();
    this.me.teleport(tile);
    this.drawRange();
    this.session.sendMove(tile.x, tile.y, 0);
    this.session.saveLater(tile);
    this.advField?.enter(tile);
    this.hud.toast('미로 입구로 돌아왔습니다.');
  }

  /** [귀환]: 확인 창 뒤 판을 끝낸다(BP 0과 같은 양을 가져감). */
  private askReturn() {
    if (this.advBusy || anyModalOpen() || !this.adventure.view?.inRun) return;
    confirmReturn(document.getElementById('hud')!, () => void this.adventureLeave());
  }

  /**
   * 언덕 맵 [귀환하기](2026-12-22): 확인 창 뒤 시작마을로 간다. 서는 칸은 뒷산에서 걸어 돌아왔을 때와 같은 뒷산 길목 앞(arrivalFor, (49, 3))이다.
   * 창을 연 사이에 맵을 옮겼거나 쓰러졌으면 가지 않는다.
   */
  private returningTo?: string;

  private askHillReturn(journey?: string) {
    const ready = () => isHillMap(this.mapId) && !this.traveling && !this.down && !this.advBusy;
    if (!ready() || anyModalOpen()) return;
    // 갈림길에서는 돌아가면 그 판이 끝난다(2026-12-29 사용자 "귀환하기 하면 그 판은 끝인것이다")
    const { road } = this;
    if (road?.going) {
      confirmHillReturn(document.getElementById('hud')!, () => {
        if (!ready()) return;
        this.returningTo = journey;
        void road.quit().finally(() => {
          if (!this.traveling) this.returningTo = undefined;
        });
      }, '이번 판을 끝낼까요?');
      return;
    }
    confirmHillReturn(document.getElementById('hud')!, () => {
      if (ready()) this.travel(DEFAULT_MAP, undefined, isPlainMap(this.mapId) || isRunMap(this.mapId) ? PLAIN_FLAG : arrivalFor(DEFAULT_MAP, 'backhill'));
    });
  }

  private async adventureLeave() {
    if (this.advBusy) return;
    this.advBusy = true;
    const view = await adventureReturn();
    this.advBusy = false;
    if (typeof view === 'string') {
      this.hud.toast('귀환하지 못했습니다', failText(view));
      return;
    }
    const { result, ...rest } = view;
    this.adventure.set(rest);
    // 가져온 골드는 결과 화면 뒤 마을에 서면 계정 줄에서 오른다(디자인 adventure-ui.md 16절).
    this.hud.holdGold();
    this.economy.setGold(toGold(rest.townGold, this.economy.gold));
    if (result) this.showAdventureResult(result);
    else this.travel(DEFAULT_MAP, () => this.hud.releaseGold());
  }

  /**
   * 모험 전투 하나(맵 위 몬스터 곁에서 버튼·Enter). 결과는 서버가 정하고(레벨과 구역 보너스도 몬스터 자리로) 여기서는 차례 목록을 그린다.
   * 서버는 직전 전투와 2.5초 안이면 받지 않으므로, 결과 줄을 일찍 닫고 바로 다시 누르면 남은 시간만큼 기다렸다가 부른다.
   * 누르면 서버 요청을 먼저 보내고 그동안 들어가기 소용돌이를 돌린다(battleIntro.ts). 둘 다 끝나면 전투 창을 연다.
   * 소용돌이가 필드를 찍은 뒤부터 전투 창이 닫힐 때까지 뒤의 필드는 그리지 않는다(Phaser 루프를 재움, 기획 13장).
   */
  private async adventureFight(zone: string, monster: FieldMonster) {
    if (this.advBusy) return;
    this.advBusy = true;
    // 전투 화면에서는 게임 루프가 쉬어 watchStick이 돌지 않으므로 당기던 손가락을 여기서 놓는다.
    this.stick?.drop();
    // 정보 칸 레벨 업 막대(마을 레벨 등)나 위 HUD 금화 오르기가 돌고 있으면 끝 모습으로 가고 싸운다. 장신구 바꾸기 목록은 닫는다.
    this.hud.finishLevel();
    this.advField?.finishGold();
    this.advField?.closeTrinketPick();
    this.clearRoute();
    const root = document.getElementById('hud')!;
    const before = this.adventure.view;
    const frame = monsterArt(monster.art)?.frame;
    const mapId = this.mapId;
    // 그 맵 전투 배경을 소용돌이 동안 받기 시작한다(같은 그림은 처음 한 번, playBattle이 기다림)
    void loadMapBg(mapId).catch(() => null);
    const request = (async () => {
      const gap = FIGHT_GAP_MS - (performance.now() - this.advFoughtAt);
      if (gap > 0) await new Promise((resolve) => window.setTimeout(resolve, gap));
      this.advFoughtAt = performance.now();
      return adventureBattle(mapId, monster.x, monster.y);
    })().catch(() => 'failed');
    const cam = this.cameras.main;
    const body = this.advField?.bodyOf(monster);
    const view = cam.worldView;
    const at = body ? { x: (body.x - view.x) / view.width, y: (body.y - view.y) / view.height } : { x: 0.5, y: 0.5 };
    const intro = new BattleIntro(this.game, swirlKind(frame?.role ?? (monster.kind === 'normal' ? 'normal' : 'boss'), this.advClosedAt), at);
    sound.play(monster.kind === 'normal' ? 'battle_start' : 'battle_boss');
    const [battle] = await Promise.all([request, intro.done]);
    if (typeof battle === 'string') {
      this.game.loop.wake();
      intro.leave();
      this.keys.releaseDirections();
      this.advBusy = false;
      this.advField?.settle();
      // 이번 판에 이미 이긴 보스·중간 보스·수문장(다른 탭·예전 화면에서 이김): 안내 없이 서버 값을 다시 받아 맞춘다(그 몬스터가 사라짐, 화면 안내 문구 금지).
      if (battle === 'already won') {
        const result = await this.adventure.refresh();
        if (result && typeof result !== 'string') this.showAdventureResult(result);
        return;
      }
      sound.play('deny');
      this.hud.toast('싸우지 못했습니다', failText(battle));
      return;
    }
    const zones = before?.zones ?? battle.state.zones;
    const place = zones.findIndex((z) => z.id === zone);
    const main = this.adventure.weapon(battle.state.mainWeapon);
    const dropped = this.adventure.weapon(battle.drop);
    const mini = monster.kind === 'mini' ? zones[place]?.minis.find((m) => m.name === monster.slot) : undefined;
    this.session.sendFight(true);
    const levelBefore = before?.inRun ? before.level : '1';
    // 이긴 전투로 판 레벨이 오르고 판이 이어지며 포인트가 남으면(저절로 나누기 끔) 필드로 돌아온 뒤 레벨 업 창을 띄운다.
    const s = battle.state;
    const levelUp = battle.win && !battle.ended && battle.level !== levelBefore && !s.auto && s.points !== '0';
    try {
      await playBattle(root, battle, {
        zoneName: zones[place]?.name ?? '',
        miniName: mini?.name ?? null,
        foe: frame ? { art: monster.art, name: frame.name ?? '', role: frame.role } : null,
        hero: myBattleSheet(),
        levelBefore,
        expBefore: before?.inRun ? before.exp : '0',
        goldBefore: before?.inRun ? before.runGold : '0',
        pointsBefore: before?.inRun ? before.points : '0',
        weapon: main ? { id: main.id, art: main.art } : null,
        drop: dropped ? { name: dropped.name, star: dropped.star, art: dropped.art, card: (parent) => weaponInfoCard(parent, this.adventure, dropped, battle.dropCopies || 1) } : null,
        onBackdrop: intro.hasBackdrop,
      });
    } finally {
      this.game.loop.wake();
      intro.leave();
      this.advClosedAt = performance.now();
      // 결과 칸이 닫힐 때 누르고 있던 방향 키는 잊는다(손을 떼고 다시 눌러야 걷는다. 방금 싸운 몬스터 쪽이면 저절로 또 싸우게 되므로, 에이전트가 정함).
      this.keys.releaseDirections();
      // 레벨 업 창이 뜰 때까지(장막이 걷히는 동안) 필드 입력은 계속 막는다.
      if (!levelUp) this.advBusy = false;
      // 레벨 막대·금화는 결과 칸에서 보였으니 정보 칸과 위 HUD는 끝 값으로 조용히 맞춘다.
      this.runQuiet = true;
      this.adventure.set(battle.state);
      this.runQuiet = false;
      this.session.sendFight(false);
    }
    this.advField?.settle();
    // BP를 다 써서 모험이 끝났으면 가져온 골드는 결과 화면 뒤 마을에 서면 오른다.
    if (battle.ended) this.hud.holdGold();
    this.economy.setGold(toGold(battle.state.townGold, this.economy.gold));
    if (levelUp) {
      // 장막이 걷힌 뒤(150ms) 레벨 업 창
      await new Promise((resolve) => window.setTimeout(resolve, LEAVE_MS));
      this.advBusy = false;
      this.advField?.openLevelUp(levelBefore, battle.level, battle.points);
    }
    // 판이 끝났으면 결과는 서버에 남아 있고 adventure_state가 한 번 준다(새로고침해도 다음에 뜸).
    if (battle.ended) {
      const result = await this.adventure.refresh();
      if (result && typeof result !== 'string') this.showAdventureResult(result);
      else this.hud.releaseGold(COUNT.gold);
    }
  }

  /** 발소리: 두 칸에 한 번, 1→2→3 돌아가며. 건물 안(층·방·발코니)은 바닥 소리(sound-plan.md 3-5). */
  private footstep(id: string, at: Tile, mine: boolean) {
    // 거울처럼 닦인 바닥은 걸음마다 또각거린다.
    if (this.mapId === 'castlerun_polish') return void sound.play('run_polish', mine ? {} : { at, who: id });
    const n = (this.steps.get(id) ?? 0) + 1;
    this.steps.set(id, n);
    if (n % 2) return;
    const k = ((n / 2 - 1) % 3) + 1;
    const land = isHillMap(this.mapId) ? hillMap(this.mapId) : null;
    const inside = (x: number, y: number, r: number) => (at.x + 0.5 - x) ** 2 + (at.y + 0.5 - y) ** 2 <= r * r;
    const hard = isTower(this.mapId) || (land?.look && HARD_GROUND.has(land.look)) ||
      (land?.look === 'cloud' && (onHillPath(land, at.x, at.y) || land.plazas?.some(({ x, y, r }) => inside(x, y, r)))) ||
      land?.soils?.some(([kind, x, y, r]) => kind === 'stone' && inside(x, y, r));
    const key = `step_${hard ? 'floor' : 'grass'}_${k}` as SfxKey;
    sound.play(key, mine ? {} : { at, who: id });
  }

  /**
   * 지금 맵에 맞는 곡을 튼다(sound-plan.md 1절): 시작마을은 KST 낮·밤, 숨은 방(맵 hideout)은 비밀 방 곡,
   * 보스 마당은 이번 판에 그 지역 보스를 잡았으면 지역 곡. 같은 곡이면 그대로 이어 튼다.
   */
  private syncBgm(fade = BGM_FADE) {
    const id = this.mapId;
    const phase = this.daylight?.current;
    let key = bgmForMap(id, phase === 'evening' || phase === 'dawn');
    if (isBossYard(id) && this.bossBeatenHere()) key = zoneBgm(id);
    sound.playBgm(key, fade);
  }

  /** 이번 판에 이 보스 마당 지역의 보스를 잡았는지 */
  private bossBeatenHere() {
    const zone = this.adventure.zoneOfMap(this.mapId)?.id;
    return zone !== undefined && !!this.adventure.view?.runBosses.includes(zone);
  }

  /** 보스 마당에서 보스를 잡으면 2초 뒤 지역 곡으로 2초 겹쳐 돌아간다(sound-plan.md 1절 13번). */
  private watchBossBgm() {
    if (!isBossYard(this.mapId) || !this.bossBeatenHere()) return;
    window.clearTimeout(this.bossBgmTimer);
    const map = this.mapId;
    this.bossBgmTimer = window.setTimeout(() => {
      if (this.mapId === map) this.syncBgm(2);
    }, 2000);
  }

  /** 모험 맵(입구 맵 포함)인지. 그 맵에서는 I가 마을 인벤토리 대신 스텟 판과 장비창을 연다. */
  /** 3D로 타는 화면이 게임을 덮고 있는지 */
  get rideCovers() {
    return this.transit.viewing && !this.cameras.main.visible;
  }

  /** Esc: 3D로 타는 중이면 내린다. 받았으면 true */
  leaveRideView() {
    if (!this.transit.viewing) return false;
    if (this.canAct) this.transit.getOff();
    return true;
  }

  get inAdventure() {
    return isAdventure(this.mapId);
  }

  /** 모험 맵에서 I: 스텟 판과 장비창을 열고 닫는다(2026-11-21 P에서 I로). 모험 맵이 아니면 false. */
  adventureStatsKey() {
    if (!this.advField || anyModalOpen()) return false;
    this.advField.toggleStats();
    return true;
  }

  /** Esc: 모험 스텟 판과 장비창을 함께 닫는다(레벨 업 창은 제 키로 닫음). */
  closeAdventureStats() {
    this.advField?.closeStats();
  }

  /** 판 결과 화면. 모험 맵에서 끝난 판이면(BP 0, 귀환) [마을로]로 시작마을 모험하기 포탈 앞에 간다. */
  /**
   * 모험 결과 화면. [마을로]면 마을에 선 뒤 붙잡아 둔 계정 줄 골드가 600ms 동안 오른다.
   * 마을로 가지 않고 닫으면(Esc, [확인]) 닫을 때 오른다.
   */
  private showAdventureResult(result: AdvResult) {
    const toVillage = isAdventure(this.mapId) ? () => this.travel(DEFAULT_MAP, () => this.hud.releaseGold()) : undefined;
    showAdventureResult(document.getElementById('hud')!, result, this.adventure, toVillage).whenClosed(() => {
      if (!this.traveling) this.hud.releaseGold();
    });
  }

  /** 가진 자원을 모두 판다. 금액은 서버가 계산한다. */
  async sellEverything() {
    const before = this.economy.gold;
    const gold = await this.session.sellAll();
    if (gold === null) {
      sound.play('deny');
      this.hud.toast('정산에 실패했습니다', '잠시 후 다시 시도해 주세요');
      return;
    }
    moments.sold('loot_sold', this.economy.entries(), this.shop);
    this.economy.setSold(gold);
    this.hud.toast(`+${goldText(gold - before)}`, '수고하셨습니다. 내일도 나오세요.');
  }

  /** 상점에서 작업 도구를 산다. 효과는 서버의 harvest가 적용한다. */
  async buyTool({ id, name, price }: ShopTool) {
    // buy_tool은 남은 골드만 돌려주므로 친밀도 할인으로 깎인 값은 화면 견적으로 센다(2026-12-12).
    const saved = BigInt(price) - this.economy.discounts.same('tool', price);
    const gold = await this.session.buyTool(id);
    if (gold === null) {
      sound.play('deny');
      this.hud.toast('살 수 없습니다', '잠시 후 다시 시도해 주세요');
      return;
    }
    sound.play('buy');
    this.economy.spendDiscount('tool', saved);
    this.economy.setToolBought(id, gold);
    this.hud.toast(`${name} 구매 완료`, '가지고 있으면 자동으로 적용됩니다');
  }

  /** ITS'room 카운터에서 스텟을 amount만큼 올린다. */
  async buyStat(id: StatId, amount: number) {
    const bought = await this.session.buyStat(id, amount);
    if (!bought) {
      sound.play('deny');
      this.hud.toast('살 수 없습니다', '잠시 후 다시 시도해 주세요');
      return;
    }
    sound.play('stat_up');
    this.economy.spendDiscount('stat', bought.saved);
    this.economy.setStatBought(id, bought.value, bought.gold);
    if (id === 'hp') this.raiseMaxHp(maxHpOf(bought.value));
  }

  /** HP 스텟을 샀다. 서버처럼 지금 체력도 늘어난 만큼 채우고(쓰러져 있으면 그대로), 같은 맵 사람들에게 새 체력 막대를 알린다. */
  private raiseMaxHp(maxHp: number) {
    const gained = maxHp - this.me.maxHp;
    this.me.maxHp = maxHp;
    this.setMyHp(this.me.isDown ? 0 : this.me.hp + gained);
    const { x, y } = this.me.tile;
    this.session.sendMove(x, y, 0);
  }

  /** F: 직접 하는 낚시가 받는지. 서서 하는 일을 하는 중이거나 그 찌가 손 닿는 곳에 있으면 예전 일이 먼저다. */
  private fishKey() {
    if (this.workStartedAt !== null) return false;
    return this.fishing.key();
  }

  /** F로 작업을 시작하거나 멈춘다. 움직이면 멈춘다. */
  private toggleWork() {
    if (this.workStartedAt !== null) {
      this.stopWork();
      return;
    }
    if (!MAPS[this.mapId].work) return;
    const spot = this.world.spotNear(this.me.tile);
    if (!spot) {
      this.hud.toast('손이 안 닿습니다', '자원 바로 옆에 붙어서 F를 누르세요');
      return;
    }
    this.startWork(spot);
  }

  /** 손이 닿는 자원 칸 spot에서 일을 시작한다(F, 휴대폰은 자원 누르기). 다른 자원을 하고 있었으면 바꾼다. */
  private startWork(spot: Tile) {
    if (!MAPS[this.mapId].work) return;
    this.stopWork();
    this.me.face(Math.sign(spot.x - this.me.tile.x), Math.sign(spot.y - this.me.tile.y));
    this.workStartedAt = performance.now();
    this.workSpot = spot;
    this.harvestFails = 0;
    this.startWorkFx(this.session.profile.id, this.me, spot);
    this.announceWork();
  }

  /** 작업 동작을 그린다. 다른 사람이 일을 시작했을 때도 쓴다. */
  private startWorkFx(id: string, avatar: Avatar, spot: Tile) {
    const place = this.economy.workplace(this.mapId);
    if (!place) return;
    const image = this.spotImages.get(`${spot.x},${spot.y}`) ?? null;
    this.workFx.start(id, place.id, avatar, spot, image, place.gatherMs);
  }

  /** 일을 시작하거나 멈춘 것을 같은 맵 사람들에게 알린다(이동 알림에 일하는 칸이 실린다). */
  private announceWork() {
    const { x, y } = this.me.tile;
    this.session.sendMove(x, y, 0);
  }

  private stopWork() {
    this.fishing.cancel();
    if (this.workStartedAt === null) return;
    this.workStartedAt = null;
    this.workSpot = null;
    this.tags.setProgress(this.session.profile.id, null);
    this.workFx.stop(this.session.profile.id);
    this.announceWork();
  }

  /**
   * 일한 시간이 채집 시간을 넘으면 자원을 하나 얻는다. 화면 갱신(update)과 함께, 창을 내리거나 다른 탭으로 가도
   * 멈추지 않는 시계(startTicker)에서도 부른다(2026-11-11 사용자 요청). 시각은 performance.now라 숨어 있어도 흐른다.
   */
  private updateWork() {
    if (this.workStartedAt === null) return;
    const place = this.economy.workplace(this.mapId);
    if (!place) {
      this.stopWork();
      return;
    }
    const now = performance.now();
    const progress = (now - this.workStartedAt) / place.gatherMs;
    this.tags.setProgress(this.session.profile.id, progress);
    if (progress < 1) return;
    this.workStartedAt = now;
    void this.collectResource();
  }

  private async collectResource() {
    const result = await this.session.harvest();
    if (typeof result === 'string') {
      this.harvestFailed(result);
      return;
    }
    this.harvestFails = 0;
    const info = this.economy.lootItem(result.item);
    if (!info) return;
    const rare = this.economy.isRare(info);
    // 보통 자원은 얻음 소리, 귀한 자원은 WorkFx.finish가 resource_rare를 낸다.
    if (!rare) sound.play('resource_get');
    this.workFx.finish(this.session.profile.id, rare, true);
    this.session.sendHarvest(rare);
    if (this.mapId !== 'fishing' && this.mapId === info.workplace) moments.work(result.item, result.count);
    this.economy.add(result.item, result.count);
    // 같은 것을 잇달아 거두면 한 장에 수와 경험치를 더한다
    this.hud.toast('', info.blurb, this.economy.isRare(info), undefined, {
      key: `gain:${result.item}`,
      add: [result.count, Number(result.gained)],
      title: ([count, gained]) => `${count > 1 ? `${info.name} ×${count}` : info.name} 획득 (${info.price}G) · 경험치 +${gained}`,
    });
    this.gainExp(BigInt(result.level), result.exp);
  }

  /** 서버가 작업을 거절했다. 연달아 거절하면 일을 멈추고 까닭을 알린다. */
  private harvestFailed(reason: HarvestFail) {
    this.harvestFails++;
    if (this.harvestFails < HARVEST_FAILS_TO_STOP || this.workStartedAt === null) return;
    this.stopWork();
    if (reason === 'elsewhere') {
      this.hud.toast('분신술은 아직 못 배웠습니다', '같은 계정이 다른 창에서 다른 곳에 가 있어 일을 멈췄습니다. 다른 창을 닫고 새로고침하세요');
    } else {
      this.hud.toast('일이 손에 안 잡힙니다', byInput('서버가 연달아 받아 주지 않아 일을 멈췄습니다. F로 다시 시작하세요', '서버가 연달아 받아 주지 않아 일을 멈췄습니다. 자원을 눌러 다시 시작하세요'));
    }
  }

  /** 내 레벨과 경험치가 바뀌었다. 작업 결과와 서버 알림이 둘 다 오므로 지금보다 앞설 때만 바꾼다. */
  private gainExp(level: bigint, exp: number) {
    if (level < this.level || (level === this.level && exp <= this.exp)) return;
    const leveled = level > this.level;
    this.level = level;
    this.exp = exp;
    // 레벨이 오르면 정보 칸 막대가 돌고, 그동안 내 이름표 숫자는 막대(showAnimatedLevel)가 맞춘다.
    const animated = this.hud.setLevel(level, exp, leveled);
    if (!leveled) return;
    moments.after('level', () => ({ level: Number(level) }), () => !this.canAct);
    sound.play('level_up');
    this.session.refreshPresence();
    if (!animated) this.showLevel(this.session.profile.id, level);
    const up = `마을 레벨 업! Lv. ${formatNumber(level)}`;
    this.hud.toast(up, `다음 레벨까지 경험치 ${formatNumber(levelNeed(level))}`, false, undefined, { key: 'level', add: [], title: () => up });
  }

  /**
   * 이름표 레벨. 모험 맵에서는 판 레벨(연보라 .adv-run, 판이 없으면 이름만)이고 그 밖은 마을 레벨이다
   * (2026-11-18 사용자 "게임에 들어가면 인게임 레벨이 나오도록", 디자인 adventure-ui.md 14절).
   */
  private showLevel(id: string, level: bigint) {
    if (!isAdventure(this.mapId)) {
      this.tags.setLevel(id, `Lv. ${formatNumber(level)}`, false);
      return;
    }
    const run = id === this.session.profile.id ? this.currentRun() : (this.otherRuns.get(id) ?? null);
    this.tags.setLevel(id, run ? `Lv. ${formatNumber(BigInt(run))}` : '', true);
  }

  /**
   * 정보 칸 레벨 업 막대가 도는 동안 보이는 레벨을 내 이름표에도 쓴다(pop이면 같이 튄다). 끝에는 끝 레벨로 한 번 온다.
   * 막대가 마을 것인데 모험 맵에 와 있거나 그 반대면(도는 중에 맵을 옮김) 지금 맵의 레벨을 쓴다.
   */
  private showAnimatedLevel(level: bigint, pop: boolean) {
    const id = this.session.profile.id;
    const run = isAdventure(this.mapId);
    if (this.hud.barMode !== (run ? 'run' : 'town')) {
      this.showLevel(id, this.level);
      return;
    }
    this.tags.setLevel(id, `Lv. ${formatNumber(level)}`, run);
    if (pop) this.tags.popLevel(id);
  }

  /** 모험 맵 판 값을 정보 칸과 내 이름표에 맞춘다. 판 레벨이 오르면 정보 칸 막대가 돌고(내 이름표도 같이) 같은 맵 사람들에게 알린다. */
  private refreshRunLevel() {
    const run = this.currentRun();
    const leveled = !this.runQuiet && run !== null && this.shownRunLevel !== null && BigInt(run) > BigInt(this.shownRunLevel);
    const changed = run !== this.shownRunLevel;
    this.shownRunLevel = run;
    const view = this.adventure.view;
    let animated = false;
    if (!isAdventure(this.mapId)) this.hud.setRun(null);
    else if (!run || !view) this.hud.setRun('none');
    else animated = this.hud.setRun(runStatus(run, view.exp, view.power.hp), leveled);
    if (!changed) return;
    if (!animated) this.showLevel(this.session.profile.id, this.level);
    this.session.refreshPresence();
  }

  /** 자료로 더한 건물의 엘리베이터 칸(cityRooms.ts lift): 그 엘리베이터가 서는 층 이름만 뜨고 고르면 그 층 엘리베이터 앞에 선다. */
  private openLift() {
    const stops = liftStops(this.mapId);
    openPickList(
      document.getElementById('hud')!,
      '엘리베이터',
      stops.map((s) => ({ label: s.floor, here: s.map === this.mapId })),
      (i) => {
        sound.play('elevator');
        this.travel(stops[i].map, undefined, stops[i].stand);
      },
    );
  }

  /**
   * 포탈을 타면 화면을 어둡게 한 사이에 맵을 바꾼다. arrival을 주면 그 칸에 선다(없으면 arrivalFor).
   * onFoot은 길 끝에서 이어진 맵으로 걸어 넘어간 것(mapLinks.ts): 포탈 소리가 없고 누르고 있던 방향으로 이어 걷는다.
   * veiled는 먹 장막이 이미 화면을 덮은 것(runTrip.ts): 어둡게 하지 않고 준비되는 대로 바꾼다.
   * 걸어 넘어갈 때는 화면 방향도 들고 간다. 맵마다 기억한 방향이 다르면 누르던 키가 온 쪽을 가리켜 길 끝에서 두 맵을 오락가락하기 때문이다.
   */
  private travel(to: MapId, onArrive?: () => void, arrival?: Tile, onFoot = false, veiled = false) {
    // 가던 길이 아닌 곳으로 넘어간다: 저절로 걷기는 여기까지다
    if (this.trail && to !== this.trail.next && !(this.trailStory && landmarkMap(to) === this.trail.task?.map)) this.restTrail();
    if (VIEW3D_ON) {
      this.transit.closeView();
      this.eventRoom?.closeView();
    }
    this.barnGap.close();
    const returning = to === 'plains' ? homecoming(isRunMap(this.mapId) ? this.road?.run : null,
      this.inAdventure ? this.adventure.zoneOfMap(this.mapId)?.id : undefined) : undefined;
    const leaving: Moment | undefined = this.mapId === 'mine' && to !== 'mine' && this.mine.run
      ? { moment: 'mine', facts: { floor: this.mine.run.floor } } : moments.leaveWork();
    moments.reset();
    this.crossing = onFoot;
    this.clearRoute();
    this.workGoal = null;
    this.press = null;
    if ((to === 'elevator' || to === 'villa_lift') && isTower(this.mapId)) this.elevatorFloor = this.mapId;
    this.traveling = true;
    // 어두워지는 사이에 얹은 것이 화면을 덮으면 그리기가 쉬어 넘어가지 못한다
    this.extras?.abort();
    this.offerExtras();
    this.stopWork();
    this.dropSeat();
    // 엘리베이터(아이티공간, 빌라)에서 층으로 가면 층에 닿을 때 엘리베이터 소리, 그 밖은 떠날 때 포탈 소리
    const riding = this.mapId === 'elevator' || this.mapId === 'villa_lift';
    if (!riding && !this.doorPass && !onFoot && !veiled) sound.play(to === 'hideout' ? 'secret' : 'portal');
    const cam = this.cameras.main;
    if (onFoot && canTurn(to)) saveTurn(to, viewTurn());
    this.bakeAhead(to);
    // 자료로 더한 방의 소품 그림(city/)은 처음에 읽지 않으므로 어두워지는 동안 읽는다(cityRooms.ts roomSprites).
    const roomArt = [...roomSprites(to).flatMap(spriteViews), ...dressSprites(to).flatMap(spriteViews), ...(isCityRoom(to) ? hillNpcSprites(to) : [])].filter((name) => !hasSprite(name));
    const roomReady = roomArt.length ? ensureSprites(roomArt) : null;
    const arrive = () => {
      if (riding) sound.play('elevator');
      const tile = arrival ?? arrivalFor(to, this.mapId);
      // 출발 전에 문으로 나갔다면 방을 치우기 전에 돌아갈 사람을 기억한다.
      const waiting = this.roomStep();
      if (waiting?.kind === 'walk' && !this.escort && (!this.trail || this.trail.journey?.line === waiting.line)) {
        this.journey = waiting.id;
        this.returnWalk = waiting.line;
        this.endTrail();
      }
      this.clearMap(to);
      this.showMap(to);
      this.me.teleport(tile);
      this.journeyGoal = undefined;
      if (this.escort && !this.escort.bubbles?.[to] && to !== this.escort.end?.map && landmarkMap(to) !== landmarkMap(this.escort.place.map)) this.setEscort();
      else this.showEscort();
      this.showMyMate();
      this.myMate.arrived();
      if (!onFoot) this.keys.releaseDirections();
      this.drawRange();
      const changed = this.session.changeMap(to, tile.x, tile.y);
      // 서버는 저장한 지도에서 표시를 찾는다. 기다리는 동안 화면 전환은 그대로 진행한다.
      if (to === DEFAULT_MAP || isHillMap(to)) {
        const world = this.world;
        void changed.then(() => {
          if (this.world === world) void this.enterSigns(to);
        }, () => undefined);
      }
      if (guestTasks.journeys.length) void changed.then(() => guestTodos());
      if (quests.book) void changed.then(() => quests.changed('visit'));
      if (to === 'plains' || leaving) {
        const world = this.world;
        void changed.then(() => {
          if (this.world !== world || this.traveling) return;
          if (to === 'plains') void this.storyAt('town', null, undefined, returning ?? leaving);
          else moments.arrived(leaving);
        }, () => undefined);
      }
      // 이름표는 화면이 다 밝아진 뒤에 보인다
      if (veiled) this.tags.veil(false);
      else {
        cam.once('camerafadeincomplete', () => this.tags.veil(this.traveling));
        cam.fadeIn(FADE_MS);
      }
      this.traveling = false;
      onArrive?.();
      const line = this.returningTo;
      this.returningTo = undefined;
      if (line && to === DEFAULT_MAP && guestTasks.journeys.some(s => s.line === line)) this.aimStory(line);
    };
    // 주방 안 소품 그림은 처음 들어갈 때 읽는다(2026-12-24). 화면이 어두워지는 동안 읽고, 덜 읽혔으면 다 읽은 뒤에 들어간다.
    if (to === DEFAULT_MAP && !this.textures.exists(this.fieldTextureKey(savedTurn(to)))) prepareVillageField();
    if (to === 'kitchen') void ensureSprites(kitchenRoomSprites());
    // 시작마을 가게 안 소품 그림도 같은 길이다(2026-12-25, shopRooms.ts).
    const shopArt = shopRoomSprites(to).flatMap(spriteViews);
    if (shopArt.length) void ensureSprites(shopArt);
    // 가게 안 바닥과 벽 그림도 어두워지는 동안 나눠 굽는다(들어가는 프레임에 한 번에 굽지 않게). 덜 구웠으면 전처럼 들어가서 굽는다.
    // 시작마을 주점과 단독주택 안(2026-12-25, rooms/town.ts)도 같은 길이다.
    const largeRoom = StoreLife.owns(to) || (to.startsWith('school_') && BIG_FLOORS.has(to));
    if ((BIG_FLOORS.has(to) && !largeRoom) || to === 'tower1') {
      // 큰 층은 다 그리기 전에 들어가면 남은 바닥을 한 프레임에 다시 그리게 된다.
      const r = savedTurn(to);
      const key = interiorKey(to, r);
      if (!this.textures.exists(key)) {
        this.floorBaker.drop(key);
        const ahead = { key, r, to, arrive: null, art: false, warm: [], snow: [], waitFrom: 0 };
        this.ahead = ahead;
        const bake = () => {
          if (this.ahead !== ahead) return;
          this.floorBaker.want(to, r, mapSize(to), true);
          ahead.art = true;
        };
        if (roomReady) void roomReady.then(bake);
        else bake();
      }
    } else if (isShopRoom(to) || bakesAhead(to) || Object.hasOwn(TOWN_ROOMS, to) || isLandmarkRoom(to) || largeRoom) {
      const bake = () => this.floorBaker.want(to, savedTurn(to), mapSize(to), true);
      // 벽에 들어가는 그림은 바닥과 함께 굽기 전에 읽어야 한다.
      if (roomReady && roomArt.some((name) => WALL_ART.has(name) || wellProps(to).length > 0)) void roomReady.then(bake);
      else bake();
    }
    const dark = () => {
      if (this.ahead) this.ahead.arrive = arrive;
      else if (to === 'kitchen' && !kitchenRoomSprites().every(hasSprite)) void ensureSprites(kitchenRoomSprites()).then(arrive);
      else if (shopArt.length && !shopArt.every(hasSprite)) void ensureSprites(shopArt).then(arrive);
      else if (largeRoom) void Promise.resolve(roomReady).then(() => this.largeRoomBaked(to)).then(arrive);
      else if (roomReady) void roomReady.then(arrive);
      else arrive();
    };
    this.tags.veil(true);
    if (veiled) return dark();
    cam.once('camerafadeoutcomplete', dark);
    cam.fadeOut(FADE_MS);
  }

  /** 백화점과 학교의 큰 방은 어두운 동안 손님 그림과 바닥을 여러 프레임에 나눠 다 구운 뒤 들어간다. */
  private largeRoomBaked(to: MapId) {
    guestAtlas(this);
    const key = interiorKey(to, savedTurn(to));
    const until = performance.now() + 4000;
    // 소품 그림 올리기와 가리기 검사에 쓰는 알파 읽기도 들어가는 프레임에 몰리지 않게 여기서 나눠 한다.
    const warm = roomSprites(to).flatMap((name) => (savedTurn(to) ? spriteViews(name) : [name])).filter(hasSprite);
    return new Promise<void>((done) => {
      const look = () => {
        const t0 = performance.now();
        if (warm.length) {
          while (warm.length && performance.now() - t0 < AHEAD_BUDGET_MS) wholeAlpha(this.textures.get(this.spriteTexture(warm.pop()!)).getSourceImage());
          requestAnimationFrame(look);
          return;
        }
        if (this.floorBaker.want(to, savedTurn(to), mapSize(to), true) || this.textures.exists(key) || performance.now() > until) return done();
        this.floorBaker.step(DARK_BUDGET_MS, false);
        requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
    });
  }

  /**
   * 높낮이가 있는 맵은 바닥에 절벽까지 칠해 굽는 데 다른 작업장의 네 배쯤 걸린다. 처음 들어갈 때 한 프레임에 굽느라 멈추지 않게,
   * 화면이 어두워지는 동안부터 나눠 굽고 다 구워지면 맵을 바꾼다(2026-12-19, 제가 정한 것). 이미 구웠으면 바로 들어간다.
   */
  private bakeAhead(to: MapId) {
    const r = savedTurn(to);
    // 농장도 같은 길로 굽는다(2026-12-24: 처음 들어갈 때 바닥을 한 프레임에 굽느라 100~1,700ms 멈췄다).
    if ((!isHillMap(to) && to !== 'farm') || (this.textures.exists(workGroundKey(to, r)) && this.outland.ready(to, r))) return;
    const art = (isHillMap(to) ? hillSprites(to) : farmSprites()).flatMap(spriteViews);
    // NPC 그림은 눈을 얹지 않으므로 읽기만 한다.
    const load = isHillMap(to) ? [...art, ...hillNpcSprites(to)] : art;
    // 떠나는 맵의 남은 굽기는 어차피 버린다(clearMap). 미리 굽던 것(prepareMaps)은 이어서 굽는다.
    this.floorBaker.drop(workGroundKey(to, r), this.outland.key(to, r));
    this.floorBaker.want(to, r, 0, true);
    const capped = () => (!isHillMap(to) ? [] : hillMap(to).deepSnow ? art.filter((name) => !name.startsWith('xmas/snow-')) : SNOW_MAPS.has(to) ? this.snowedArt(hillMap(to)) : []);
    const ahead = { key: workGroundKey(to, r), r, arrive: null, art: load.every(hasSprite), warm: isHillMap(to) && WIDE_MAPS.has(to) ? hillSprites(to) : [], snow: [] as SpriteName[], to, waitFrom: 0 };
    this.ahead = ahead;
    // 대표 장소·유적 그림과 늘 눈이 깊은 맵의 눈 그림은 처음에 읽지 않으므로 이때 읽는다. 눈을 얹을 그림은 다 읽은 뒤에 고른다.
    const ready = () => {
      ahead.snow = capped();
      ahead.art = true;
      // 바깥 땅에 세우는 나무와 바위도 이때 다 읽혀 있다.
      if (this.ahead === ahead) this.wantOutland(to, r);
    };
    if (ahead.art) ready();
    else void ensureSprites(load).then(ready);
  }

  /** 곧 들어갈 수 있는 맵(prepareMaps). 아직 못 구운 것은 nextQueue에 남는다. */
  private nextMaps: HillMapId[] = [];
  private nextQueue: HillMapId[] = [];

  /**
   * 갈 곳을 고르는 화면을 여는 때 고를 수 있는 맵을 알려 주면, 고르는 동안 그 바닥과 바깥 땅을 앞에서부터 미리 굽는다(2026-12-27).
   * 다 구워진 맵은 어두워졌다 밝아지는 시간만으로 열린다. 고르지 않은 맵의 그림은 떠날 때 내린다(clearMap).
   */
  prepareMaps(ids: readonly MapId[]) {
    this.dropNextMaps(ids);
    this.nextMaps = ids.filter((id): id is HillMapId => isHillMap(id) && id !== this.mapId);
    this.nextQueue = [...this.nextMaps];
    for (const id of this.nextMaps) void ensureSprites([...hillSprites(id).flatMap(spriteViews), ...hillNpcSprites(id)].filter((name) => !hasSprite(name)));
  }

  /** 미리 구운 맵 가운데 keep에 없는 것의 그림을 내린다. */
  private dropNextMaps(keep: readonly MapId[]) {
    for (const id of this.nextMaps) {
      if (keep.includes(id) || id === this.mapId || id === this.outside) continue;
      for (let k = 0; k < 4; k++) removeFloorTexture(this.textures, workGroundKey(id, k));
      this.hills.drop(id);
      this.outland.drop(id);
    }
    this.nextMaps = [];
    this.nextQueue = [];
  }

  /** 미리 굽는 맵 하나를 한 프레임만큼 굽는다. 바깥 땅에 세우는 그림을 다 읽은 뒤에 시작한다. */
  private stepNextMaps(id: HillMapId) {
    const r = savedTurn(id);
    if (!hillSprites(id).flatMap(spriteViews).every(hasSprite)) return;
    const around = this.wantOutland(id, r, true);
    if (this.floorBaker.want(id, r, 0, true) && around) this.nextQueue.shift();
    else this.floorBaker.step(this.floorBaker.slow ? DARK_BUDGET_MS : DARK_BUDGET_MS / 2);
  }

  /** 크리스마스에 눈을 얹는 언덕 맵에 세워 둔 나무·소품과 꾸밈 시트(가구 시트 한 장은 8ms쯤 걸려 여럿이 겹치면 들어가는 프레임이 길어짐) */
  private snowedArt({ trees, props = [], pieces = [], rails = [] }: HillMap): SpriteName[] {
    ensureRoomTextures(this);
    const sheets = pieces.map(({ id }) => {
      const art = blockArt(id);
      return art.kind === 'room' ? art.sheet : art.kind === 'outdoor' ? 'room/outdoor-decor' : null;
    });
    const names = new Set<string | null>([...trees.map((t) => t.sprite), ...props.map((p) => p.sprite), ...sheets, ...rails.map(([style]) => wallSheet(style))]);
    return [...names].filter((name): name is SpriteName => name !== null && hasSprite(name as SpriteName));
  }

  /** 건물 안에 있는 동안 그림을 그대로 두는 바깥 맵(clearMap) */
  private outside: HillMapId | null = null;

  /** 마지막으로 걷고 있던 때(performance.now). 여기서부터 BAKE_STILL_MS(느린 기기는 BAKE_STILL_SLOW_MS)가 지나야 안 보이는 방향을 굽는다 */
  private bakeRestFrom = 0;

  /** 쉬는 프레임의 바닥 굽기. 높낮이가 있는 맵으로 가는 중이면 더 많이 굽고, 다 구워졌으면 들어간다. */
  private stepFloorBaker() {
    const { ahead } = this;
    if (!ahead) {
      if (this.me?.moving) this.bakeRestFrom = performance.now();
      // 시작마을 바닥이 올라올 때까지는 화면을 숨겨 두므로 다른 준비보다 먼저 한 번에 많이 굽는다.
      if (this.mapId === DEFAULT_MAP && this.ground.texture.key === '__DEFAULT') return this.floorBaker.step(DARK_SLOW_BUDGET_MS, false);
      // 돌리기를 누르고 기다리는 동안: 느린 기기는 한 번에 더 많이 구워 기다리는 시간을 줄인다.
      if (this.turnPending) return this.floorBaker.step(this.floorBaker.slow ? DARK_BUDGET_MS * 2 : TURN_BUDGET_MS);
      // 바깥 땅이 아직 안개색 바탕뿐이면 조금 더 많이 굽는다. 돌릴 때만 쓰는 그림 준비는 그 뒤 서 있을 때 한다(2026-12-26: 휴대폰에서 주택가에 접속하면
      // 이 준비가 걷는 중에 먼저 돌아 6초 동안 초당 4~16장이었다).
      if (!this.outland.ready(this.mapId, viewTurn())) return this.floorBaker.step(AHEAD_BUDGET_MS, false);
      if (this.nextQueue.length && !this.me?.moving) return this.stepNextMaps(this.nextQueue[0]);
      // 지금 보이는 방향이 아니면 걷는 동안은 굽지 않는다.
      if (!this.floorBaker.needed(viewTurn()) && performance.now() - this.bakeRestFrom < (this.floorBaker.slow ? BAKE_STILL_SLOW_MS : BAKE_STILL_MS)) return;
      return this.floorBaker.step(FLOOR_JOB_BUDGET_MS);
    }
    const floorReady = ahead.art && this.textures.exists(ahead.key);
    // 큰 맵의 건물과 기구를 한 프레임에 전부 올리지 않는다.
    if (ahead.art && ahead.warm.length) {
      const t0 = performance.now();
      if (ahead.to === 'fairgate' || ahead.to === 'schoolyard') guestAtlas(this);
      while (ahead.warm.length && performance.now() - t0 < AHEAD_BUDGET_MS) {
        const name = ahead.warm.pop()!;
        if (hasSprite(name)) this.spriteTexture(name);
      }
      return;
    }
    if (floorReady && ahead.snow.length) {
      // 눈 얹은 사본도 맵을 펼치는 프레임에 몰리지 않게 여기서 나눠 만든다.
      for (const t0 = performance.now(); ahead.snow.length && performance.now() - t0 < AHEAD_BUDGET_MS; ) this.snowyTexture(this.spriteTexture(ahead.snow.pop()!), true, ahead.to);
      return;
    }
    if (floorReady) ahead.waitFrom ||= performance.now();
    const waited = ahead.arrive !== null && performance.now() - ahead.waitFrom >= OUTLAND_WAIT_MS;
    // 맵을 펼치는 프레임에는 굽지 않는다(둘이 겹치면 한 프레임이 40ms쯤 더 길어짐).
    if (!floorReady || !(this.outland.ready(ahead.to, ahead.r) || waited)) {
      // 큰 맵의 바닥은 느린 기기에서도 긴 한 묶음(140ms)으로 굽지 않는다.
      const dark = WIDE_MAPS.has(ahead.to) ? 18 : this.floorBaker.slow ? DARK_SLOW_BUDGET_MS : DARK_BUDGET_MS;
      return this.floorBaker.step(ahead.arrive ? dark : AHEAD_BUDGET_MS);
    }
    this.ahead = null;
    // 교정은 맵 준비와 첫 화면 그리기가 같은 프레임에 몰리면 100ms를 넘는다.
    // 사라지는 화면의 갱신이 끝나고 카메라가 어두운 동안 맵을 교체한다.
    if (ahead.to === 'schoolyard' && ahead.arrive) window.setTimeout(ahead.arrive, 0);
    else ahead.arrive?.();
  }

  private animatePortals(time: number) {
    this.gale.update(time, this.game.loop.delta);
    this.starSea.update(time);
    this.abyssSea.update(time);
    this.boneWind.update(time);
    this.caveDrip.update(time);
    this.castleAir.update(time, this.me.anchor, this.others, (x, y) => !!this.road?.covers(x, y));
    this.hellAir.update(time);
    this.ashAir.update(time);
    this.denAir.update(time);
    if (this.glints.length) {
      const glint = Math.floor(time / GLINT_MS) % GLINT_FRAMES;
      if (glint !== this.glintFrame) {
        this.glintFrame = glint;
        const mist = GLINT_TONES[this.dayPhase].mist;
        this.glints.forEach((image, i) => image.setTexture(mist && i % 4 === 0 ? `__steam${(glint + i) % STEAM_FRAMES}` : `__glint${(glint + i * 5) % GLINT_FRAMES}`));
      }
    }
    if (this.steams.length) {
      const steam = Math.floor(time / STEAM_MS) % STEAM_FRAMES;
      if (steam !== this.steamFrame) {
        this.steamFrame = steam;
        this.steams.forEach((image, i) => image.setTexture(`__steam${(steam + i * 3) % STEAM_FRAMES}`));
      }
    }
    if (this.sprays.length) {
      const spray = Math.floor(time / SPRAY_MS) % SPRAY_FRAMES;
      if (spray !== this.sprayFrame) {
        this.sprayFrame = spray;
        for (const image of this.sprays) image.setTexture(`__spray${spray}`);
      }
    }
    const smokeFrame = Math.floor(time / SMOKE_FRAME_MS) % SMOKE_FRAMES.length;
    for (const smoke of this.chimneySmoke) smoke.setTexture(SMOKE_FRAMES[smokeFrame]);

    const frame = Math.floor(time / PORTAL_FRAME_MS) % PORTAL_FRAMES;
    if (frame === this.portalFrame) return;
    this.portalFrame = frame;
    for (const { portal, image, exit } of this.portalSprites) {
      image.setTexture(this.portalTexture(portal, frame));
      if (!exit) continue;
      // 나가는 문의 고리는 문 그림보다 앞이다. 내가 문 뒤에 서서 문이 비치는 동안은 발밑으로 내린다.
      const [door] = exit.images;
      const low = depthOf(portal.x, portal.y);
      // 시작마을 축사를 뒤에서 보는 방향에서는 고리가 건물 너머로 비친다.
      const behind = this.mapId === DEFAULT_MAP && !door.visible;
      image.setAlpha(behind ? BEHIND_ALPHA : 1);
      image.setDepth(behind ? BARN_FRONT() : door.alpha < 1 ? low : Math.max(low, door.depth + 0.5));
    }
  }

  /**
   * 전쟁터: 손전등 빛을 다시 계산한다. 빛 밖의 다른 플레이어는 숨기지 않고 어둠 아래에서 어둡게 보이고, 이름표만 흐리게 한다
   * (2026-11-18 사용자 "시야각 밖에 있어도 어둡게라도 상대방 캐릭터는 보여야 된다. 시야각은 단순히 밝아지는 느낌이다").
   */
  private updateVision() {
    if (!this.flashlight.active) return;
    const me = this.me.position();
    const ox = me.x + 0.5;
    const oy = me.y + 0.5;
    this.flashlight.update(
      ox,
      oy,
      this.flashlightAim(ox, oy),
      (x, y) => !this.world.inBounds(x, y) || this.world.blocksShots(x, y),
      this.world.version,
      this.time.now,
    );
    for (const [id, avatar] of this.others) {
      const at = avatar.position();
      this.tags.setDim(id, !this.flashlight.sees(at.x + 0.5, at.y + 0.5));
    }
  }

  /**
   * 손전등이 비출 방향(격자 좌표의 각도): 마우스가 있으면 마우스 쪽(2026-11-13 사용자 요청), 휴대폰처럼 터치로 하거나
   * 마우스를 아직 움직이지 않았거나 캐릭터 바로 위를 가리키면 캐릭터가 바라보는 방향이다.
   */
  private flashlightAim(ox: number, oy: number) {
    const pointer = this.input.activePointer;
    if (!pointer.wasTouch && (pointer.x !== 0 || pointer.y !== 0)) {
      const w = this.pointerWorld();
      const g = worldToGrid(w.x, w.y);
      const dx = g.gx - ox;
      const dy = g.gy - oy;
      if (dx * dx + dy * dy > 0.25) return Math.atan2(dy, dx);
    }
    const { dx, dy } = this.me.gridFacing;
    return Math.atan2(dy, dx);
  }

  /** view: 화면 왼쪽 위의 월드 자리(기본은 카메라가 마지막으로 그린 범위, 화면이 도는 동안은 placeTurnTags가 줌) */
  private placeNameTags(view: { x: number; y: number } = this.cameras.main.worldView) {
    const cam = this.cameras.main;
    const place = (id: string, x: number, y: number) => {
      this.tags.place(id, (x - view.x) * cam.zoom, (y - view.y) * cam.zoom);
    };
    const placeAvatar = (id: string, { sprite }: Avatar) => place(id, sprite.x, sprite.y - HEAD_HEIGHT);

    this.ranch?.place(place);
    placeAvatar(this.session.profile.id, this.me);
    for (const [id, avatar] of this.others) {
      const ride = this.otherRides.size ? this.otherRides.of(id) : undefined;
      // 케이블카나 유람선 안에 있어 보이지 않는 사람의 이름표는 탈것 위에 둔다.
      if (ride && !ride.ride.seat) place(id, ride.car.x, ride.car.y - ride.car.height - 2);
      else placeAvatar(id, avatar);
    }
    for (const mate of this.mates.all.values()) {
      // 케이블카나 유람선 안에 나와 함께 있으면 탈것 위에 둔다(내 이름표는 숨어 있다). 남의 것은 주인 이름표만 남긴다.
      const car = mate.avatar.isHidden && mate.ownerId === this.session.profile.id ? this.transit.view?.car : undefined;
      mate.showTag(!mate.paired && (!mate.avatar.isHidden || !!car));
      if (car) place(mate.tag, car.x, car.y - car.height - 2);
      else {
        // 나란히 서면 이름이 겹치므로 주인 이름표 바로 위에 쌓는다.
        const { sprite: body } = mate.avatar;
        const { sprite: lead } = mate.owner;
        const close = Math.abs(body.x - lead.x) < MATE_TAG_NEAR.x && Math.abs(body.y - lead.y) < MATE_TAG_NEAR.y;
        place(mate.tag, body.x, (close ? Math.min(body.y, lead.y - mate.overOwner / cam.zoom) : body.y) - HEAD_HEIGHT);
      }
    }
    for (const { image, tag, exit } of this.portalSprites) place(tag, image.x, image.y - (exit ? EXIT_TAG_HEIGHT : PORTAL_TAG_HEIGHT));
    // 가까운 길 끝 이름은 placeWayEnds만 놓는다. 여기서도 놓으면 프레임마다 두 자리를 오가며 다시 쓴다.
    for (const sign of this.signs) if (!this.wayEnds.some((way) => way.near && way.sign === sign)) place(sign.tag, sign.x, sign.y);
    this.placeStoryWay(view);
    if (this.wayEnds.length) this.placeWayEnds(view);
    this.npcs.placeTags(place, HEAD_HEIGHT);
    this.away.placeTags(place);
    this.residents.placeTags(view, cam.zoom);
    // 내 펫 말풍선(보일 때만 자리를 고침)
    const pet = this.me.pet;
    if (this.petBubble && !this.petBubble.hidden && pet) {
      const head = pet.head;
      this.petBubble.style.left = `${(head.x - view.x) * cam.zoom}px`;
      this.petBubble.style.top = `${(head.y - 2 - view.y) * cam.zoom}px`;
    }
    this.placeOtherPetTags();
  }

  /**
   * 남의 펫 이름표와 말풍선(2026-11-30 ③): 펫이 화면 안일 때만 보인다(PetFollower가 화면 밖이면 숨김).
   * 이름표는 머리 위 기분 얼굴(16px) 오른쪽 옆, 같은 높이에 둔다. 펫이 주인 바로 뒤를 따라다녀서 얼굴 위로 쌓으면 주인 이름표와 겹치기 때문이다(제가 정한 것).
   * 말풍선은 기분 얼굴 바로 위. 사람 수만큼 도는 견줌뿐이고, 보이기·글·자리는 바뀐 때만 DOM을 고친다.
   */
  private placeOtherPetTags() {
    const cam = this.cameras.main;
    const now = this.time.now;
    const view = cam.worldView;
    for (const [id, avatar] of this.others) {
      const pet = avatar.pet;
      // 화면 안(가장자리 여유 PET_TAG_MARGIN): 가만히 있는 펫은 내 카메라가 움직여도 visibleNow가 그대로라 자리로 다시 본다.
      const head = pet?.visibleNow ? pet.head : null;
      const inView = !!head && head.x > view.x - PET_TAG_MARGIN && head.x < view.right + PET_TAG_MARGIN && head.y > view.y - PET_TAG_MARGIN && head.y < view.bottom + PET_TAG_MARGIN;
      const name = inView ? avatar.petName : null;
      let tag = this.otherPetTags.get(id);
      const talking = !!tag && inView && now < tag.until;
      if (!tag) {
        if (!name) continue;
        tag = this.makeOtherPetTag(id);
      }
      const text = name ?? '';
      if (tag.text !== text) {
        tag.text = text;
        if (text) (tag.name.firstChild as HTMLElement).textContent = text;
        tag.name.hidden = text === '';
      }
      if (tag.talking !== talking) {
        tag.talking = talking;
        tag.say.hidden = !talking;
      }
      if (!head || (!text && !talking)) continue;
      const x = (head.x - view.x) * cam.zoom;
      const y = (head.y - view.y) * cam.zoom;
      if (text) {
        tag.x = x + PET_BADGE_HALF * cam.zoom;
        tag.y = y - PET_BADGE_MID * cam.zoom;
        const at = `${Math.round(x + PET_BADGE_HALF * cam.zoom)},${Math.round(y - PET_BADGE_MID * cam.zoom)}`;
        if (tag.nameAt !== at) {
          tag.nameAt = at;
          const [left, top] = at.split(',');
          tag.name.style.left = `${left}px`;
          tag.name.style.top = `${top}px`;
          this.petTagMoves++;
        }
      }
      if (talking) {
        const at = `${Math.round(x)},${Math.round(y - PET_BADGE_H * cam.zoom)}`;
        if (tag.sayAt !== at) {
          tag.sayAt = at;
          const [left, top] = at.split(',');
          tag.say.style.left = `${left}px`;
          tag.say.style.top = `${top}px`;
        }
      }
    }
    if (this.otherPetTags.size) {
      for (const [id, tag] of this.otherPetTags) {
        if (this.others.has(id)) continue;
        tag.say.remove();
        tag.name.remove();
        this.otherPetTags.delete(id);
      }
    }
  }

  /** 지금 화면에 있는 남의 펫 이름들(이름표끼리 겹치는지 함께 본다) */
  private petSideNames(): SideName[] {
    const list: SideName[] = [];
    for (const [owner, tag] of this.otherPetTags) {
      if (!tag.text) continue;
      const hide = (hidden: boolean) => {
        if (tag.covered === hidden) return;
        tag.covered = hidden;
        tag.name.style.visibility = hidden ? 'hidden' : '';
      };
      list.push({ owner, text: tag.text, x: tag.x, y: tag.y, hide });
    }
    return list;
  }

  private makeOtherPetTag(id: string): OtherPetTag {
    // 맵에 붙은 글자라 화면 판 아래 층에 단다(2026-12-06, nametags.ts mapTagLayer)
    const hud = document.getElementById('hud');
    const root = hud ? mapTagLayer(hud) : document.body;
    const say = document.createElement('div');
    say.className = 'player-tag pet-tag';
    const bubble = document.createElement('div');
    bubble.className = 'bubble';
    say.append(bubble);
    say.hidden = true;
    const name = document.createElement('div');
    name.className = 'player-tag pet-tag-side';
    const label = document.createElement('div');
    label.className = 'player-name pet-tag-name';
    name.append(label);
    name.hidden = true;
    root.append(say, name);
    const tag = { say, name, text: '', until: 0, sayAt: '', nameAt: '', talking: false, x: 0, y: 0, covered: true };
    name.style.visibility = 'hidden';
    this.otherPetTags.set(id, tag);
    return tag;
  }

  /** 다인 대화: 주민·행인 일정에 붙은 장면과 이 맵 직업 NPC 장면의 지금 턴(화면에 보이는 사람만) */
  private tickScenes(time: number) {
    const now = this.serverNow();
    const runs = [...this.residents.sceneRuns(), ...npcScenes(this.mapId, now)];
    if (!runs.length) return;
    const view = this.cameras.main.worldView;
    let npcsSeen: Npc[] | null = null;
    this.stage.tick(
      now,
      time,
      runs,
      (who) => {
        if (!who.startsWith('npc:')) return this.residents.sceneActor(who);
        npcsSeen ??= this.npcs.visible(view);
        const npc = npcsSeen.find((n) => `npc:${n.spec.id}` === who);
        if (!npc) return null;
        return { key: who, x: npc.image.x, y: npc.image.y, tile: npc.spec.stand ?? { x: npc.spec.x, y: npc.spec.y }, say: (text, ms) => this.npcs.sceneSay(npc, text, ms) };
      },
      this.crowd,
    );
  }

  /** 혼잣말(CrowdChatter): 화면에 보이는 직업 NPC(npcs.ts 규칙)와 신규 주민·행인(npcWalker.ts) */
  private crowdSpeakers(): CrowdSpeaker[] {
    const list: CrowdSpeaker[] = [];
    for (const npc of this.npcs.visible(this.cameras.main.worldView)) {
      if (npc === this.talkingNpc) continue;
      list.push({ key: `npc:${npc.spec.id}`, x: npc.image.x, y: npc.image.y, say: () => this.npcs.chatter(npc) });
    }
    for (const w of this.residents.speakers()) list.push({ key: w.tag, x: w.x, y: w.y, say: () => this.residents.chatter(w) });
    return list;
  }

  /**
   * 펫 먼저 말 걸기(chatter.ts): 내 펫, 남의 펫. 자는 펫은 말하지 않는다. NPC는 crowdSpeakers(2026-12-11부터).
   * 내 펫은 말 걸기 칸을 비우고 보냈을 때와 같은 말(talkLine, 그날 첫 인사는 뺌)을 머리 위에만 띄운다(상태 창 줄은 그대로).
   */
  private chatterSpeakers(): ChatterSpeaker[] {
    const list: ChatterSpeaker[] = [];
    const mine = this.me?.pet;
    const care = this.petCare;
    if (mine?.visibleNow && !mine.asleep && care?.kind && !this.farewelling) {
      list.push({
        key: 'pet:me',
        say: () => {
          const v = care.values();
          const { place, hour } = this.petTalkPlace();
          this.petSay(talkLine({ stage: care.stage, zero: care.zero, greet: false, fullness: v.fullness, energy: v.energy, company: v.company, place, hour }));
          return true;
        },
      });
    }
    for (const [id, avatar] of this.others) {
      const pet = avatar.pet;
      if (!pet?.visibleNow || pet.asleep) continue;
      list.push({ key: `pet:${id}`, say: () => this.otherPetSay(id, pet.weak) });
    }
    return list;
  }

  /** 남의 펫 머리 위 말풍선(PET_BUBBLE_MS). line이 없으면 먼저 하는 말(otherPetLine). 자리는 placeOtherPetTags가 고친다. */
  private otherPetSay(id: string, weak: boolean, line?: string) {
    if (!this.others.get(id)?.pet) return false;
    const tag = this.otherPetTags.get(id) ?? this.makeOtherPetTag(id);
    const { place, hour } = this.petTalkPlace();
    (tag.say.firstChild as HTMLElement).textContent = line ?? otherPetLine(place === 'campfire' ? null : place, hour, weak);
    tag.until = this.time.now + PET_BUBBLE_MS;
    this.chatter.bump(`pet:${id}`, this.time.now);
    return true;
  }

  /**
   * 미니맵. 접혀 있으면 아무것도 하지 않는다. 펼쳐 있으면 0.1초마다 내 칸, 다른 사람 칸, 블록(World.version), 맵이 바뀌었는지만 보고
   * 바뀌었을 때만 블록 목록을 만들어 다시 그린다(2026-11-16 PM "바뀔 때만 그리기", 렌더링 성능 우선).
   */
  private updateMinimap(time: number) {
    if (this.minimap.folded || time < this.nextMinimapAt) return;
    this.nextMinimapAt = time + MINIMAP_INTERVAL_MS;
    // 숨은 방 안의 사람은 방을 열지 않은 사람의 미니맵에 그리지 않는다. 전쟁터도 이제 다른 사람을 그린다(2026-11-18, 빛 밖도 보이게 바꾸며 에이전트가 정함).
    const others = [...this.others.values()].map((avatar) => avatar.tile).filter(({ x, y }) => !this.world.isVoid(x, y));
    const seen = this.minimapSeen;
    let n = 0;
    let changed = false;
    const see = (value: number) => {
      if (seen[n] !== value) {
        seen[n] = value;
        changed = true;
      }
      n++;
    };
    see(this.minimapEpoch);
    see(this.pressMarks?.epoch ?? 0);
    if (this.orchard) see(this.orchard.epoch);
    if (this.ranch) see(this.ranch.epoch);
    see(this.world.version);
    see(this.me.tile.x);
    see(this.me.tile.y);
    // 모험 보스 점: 목록이 바뀔 때(맵에 놓을 때, 이긴 뒤, 새 판)만 번호가 바뀐다. 모험 맵이 아니면 -1.
    see(this.advField?.bossDotsVersion ?? -1);
    for (const { x, y } of others) {
      see(x);
      see(y);
    }
    if (seen.length !== n) {
      seen.length = n;
      changed = true;
    }
    if (!changed) return;
    this.minimapDraws++;
    this.minimap.draw({
      me: this.me.tile,
      others,
      blocks: [...this.world.blockTiles(), ...this.world.map.walls, ...this.world.map.partitions],
      portals: this.minimapPortals(),
      presses: this.pressMarks?.fresh ?? [],
      yards: this.orchard?.yards ?? this.ranch?.yards,
      bosses: this.advField?.bossDots ?? [],
    });
  }

  /**
   * 미니맵 포탈 점: 그림 있는 포탈과, 마을 건물 문·건물 안 나가는 문(2026-11-28 포탈에서 바꿈, 문 앞 칸에 문마다 하나)이다.
   * 빌라 복도·발코니 문처럼 방 사이 문과 숨은 입구는 그리지 않는다(예전과 같음).
   */
  private minimapPortals(): Tile[] {
    const dots: Tile[] = this.world.portals.filter(showsPortal);
    for (const [x, y] of PLAIN_CAMPS[this.mapId]?.cells ?? []) dots.push({ x, y });
    for (const door of this.walkDoors) {
      const first = door.portals[0];
      if (!first || this.nearOnly.some((spot) => spot.name === MAPS[first.to as MapId]?.name && !this.isNear(spot))) continue;
      if (this.mapId === DEFAULT_MAP || first.to === DEFAULT_MAP || first.front || isHillMap(this.mapId)) dots.push(first.landing);
    }
    return dots;
  }

  /** M·미니맵 지도 버튼: 모험 지역 맵에서는 지역 전체지도, 언덕 맵과 시작마을에서는 대륙 지도, 도시 구역과 그 건물 안에서는 도시 지도를 열고 닫는다. */
  toggleChapterMap() {
    if (isRunMap(this.mapId)) return this.road?.toggleRoad();
    if (this.chapterMap.isOpen) {
      this.chapterMap.close();
      return;
    }
    if (this.worldMap.isOpen) {
      this.worldMap.close();
      return;
    }
    if (!isAdventure(this.mapId) || !advMap(this.mapId)?.zone) {
      this.openWorldMap();
      return;
    }
    this.chapterSeen = '';
    void this.chapterMap.show(this.chapterState());
  }

  /** 휴대폰 메뉴 '대륙 지도'(도시 구역에서는 '도시 지도') */
  toggleWorldMap() {
    if (isRunMap(this.mapId)) return this.road?.toggleRoad();
    if (this.worldMap.isOpen) this.worldMap.close();
    else this.openWorldMap();
  }

  /** 이 맵에서 여는 지도의 이름(대륙 지도나 도시 지도). 지도를 열지 않는 맵이면 null */
  get worldMapHere() {
    return worldMapHere(this.mapId);
  }

  private storyPin() {
    const trail = this.trail;
    if (trail?.task) return trail.task;
    const route = this.storyRoad;
    const task = route && storyTaskAt(this.mapId, route.line);
    if (task) return task;
    const step = trail ? trail.journey : this.currentStep;
    const target = step && this.goalOf(step);
    const map = target?.map ?? this.storyRoad?.to;
    if (!map || map === this.mapId) return;
    const door = landmarkPin(map);
    if (door) return door;
    if (isHillMap(map) && target?.x !== undefined && target.y !== undefined) return { map, x: target.x, y: target.y };
    return personPin(target?.npc ?? '', map, this.serverNow());
  }

  private openWorldMap() {
    if (!worldMapHere(this.mapId)) return;
    this.worldSeen = '';
    this.worldMap.show(this.worldState(), this.storyPin());
    // 처음 받기에 실패했으면 다시 묻는다(받아 둔 목록이 있으면 묻지 않음). 새로 더해지면 0.1초 갱신이 다시 굽는다.
    void myMapVisits().then((list) => this.addVisits(list));
  }

  /** 다녀온 맵을 더한다. 새로 더해졌으면 그 맵들의 지도 그림을 쉬는 틈에 미리 굽게 한다. */
  private addVisits(list: Iterable<string>) {
    const added: string[] = [];
    for (const id of list) {
      if (this.visits.has(id)) continue;
      this.visits.add(id);
      added.push(id);
    }
    if (!added.length) return;
    this.visitsVersion++;
    this.worldMap.prepare([...added, DEFAULT_MAP]);
  }

  private worldState(): WorldMapState {
    return { now: this.mapId, me: { ...this.me.tile }, visited: this.visits };
  }

  /** 대륙 지도가 열려 있으면 0.1초마다 맵·내 칸·다녀온 목록을 견주어 바뀌었을 때만 고친다(밑그림은 목록이나 맵이 바뀔 때만 굽는다). */
  private updateWorldMap(time: number) {
    if (!this.worldMap.isOpen || time < this.nextWorldAt) return;
    this.nextWorldAt = time + MINIMAP_INTERVAL_MS;
    const seen = `${this.mapId}|${this.me.tile.x},${this.me.tile.y}|${this.visitsVersion}`;
    if (seen === this.worldSeen) return;
    this.worldSeen = seen;
    this.worldMap.update(this.worldState());
  }

  private chapterState() {
    return {
      now: this.mapId,
      me: { ...this.me.tile },
      others: [...this.others.values()].map((avatar) => ({ ...avatar.tile })),
      beaten: this.adventure.view?.runBosses ?? [],
    };
  }

  /** 전체지도가 열려 있으면 0.1초마다 내 칸·맵·이긴 보스·유저 칸을 견주어 바뀌었을 때만 고친다(밑그림은 열 때와 지금 맵이 바뀔 때만 굽는다). */
  private updateChapterMap(time: number) {
    if (!this.chapterMap.isOpen || time < this.nextChapterAt) return;
    this.nextChapterAt = time + MINIMAP_INTERVAL_MS;
    const state = this.chapterState();
    const seen = `${state.now}|${state.me.x},${state.me.y}|${state.beaten.join(',')}|${state.others.map((o) => `${o.x},${o.y}`).join(';')}`;
    if (seen === this.chapterSeen) return;
    this.chapterSeen = seen;
    this.chapterMap.update(state);
  }

  private pointerWorld() {
    const pointer = this.firing ?? this.input.activePointer;
    return this.cameras.main.getWorldPoint(pointer.x, pointer.y);
  }

  /**
   * 무기를 들고 있으면 마우스 쪽으로 겨누고 커서를 조준점으로 바꾼다. 고른 칸이 무기면 모든 맵에서 손에 들고(2026-11-28 무기 금빛),
   * 공격은 어느 맵에서나 된다(2026-12-24 사용자 "공격은 모든 공간 어디에서든 다 할 수 있다"). 작업 중에는 들지 않는다(쓰러지면 Avatar가 숨김).
   */
  private updateAim() {
    const selected = this.inventory.selectedArm;
    this.trackArm(selected);
    this.me.hold(this.workStartedAt === null ? (selected?.kind ?? null) : null, selected?.gear?.level ?? 0);
    const arm = this.down || this.workStartedAt !== null ? null : selected;
    const key = arm?.key ?? null;
    if (key !== this.armedWith) {
      this.armedWith = key;
      this.input.setDefaultCursor(arm ? 'crosshair' : 'default');
      if (!arm) this.me.lowerGun();
      this.showAmmo();
    }
    if (!arm) return;
    // 당기기: 걷는 손가락 쪽이 아니라 걷는 쪽을 겨눈다. 공격하는 손가락이 있으면 그쪽이다.
    if (this.pulling && !this.firing) {
      this.me.aim((this.aimed = this.stick?.angle ?? this.aimed));
      return;
    }
    const w = this.pointerWorld();
    const { x, y } = this.me.sprite;
    this.me.aim((this.aimed = Math.atan2(w.y - (y - BULLET_HEIGHT), w.x - x)));
  }

  /** 고른 무기나 그 단계가 바뀌면(칸 넘기기, 강화, 팔기·파괴) 횃불과 같은 묶음(TORCH_ANNOUNCE_MS)으로 같은 맵에 알린다(weapon-glow.md 14-3). */
  private trackArm(arm: Arm | null) {
    const kind = arm?.kind ?? null;
    const level = arm?.gear?.level ?? 0;
    if (kind === (this.armState?.kind ?? null) && level === (this.armState?.level ?? 0)) return;
    this.armState = kind ? { kind, level } : null;
    this.queueTorchAnnounce();
  }

  /** 연사 무기는 누르고 있는 동안 계속 쏜다. */
  private updateAutoFire() {
    const arm = this.inventory.selectedArm;
    if (!arm || !WEAPONS[arm.kind].auto || !this.canAct || (isRunMap(this.mapId) && !this.firing)) return;
    // 휴대폰은 걸으려고 누른 손가락으로 쏘지 않도록 플레이어를 눌렀을 때만 연사한다.
    const pointer = this.firing ?? this.input.activePointer;
    if (pointer.wasTouch && !this.firing) return;
    if (pointer.leftButtonDown()) this.attack(arm);
  }

  private useSelectedItem() {
    if (this.inventory.memoSelected) {
      this.writeMemo();
      return;
    }
    const potion = this.inventory.selectedStack?.id;
    if (potion && isPotion(potion)) {
      void this.drinkPotion(potion);
      return;
    }
    if (this.farmClick()) return;
    const arm = this.inventory.selectedArm;
    if (arm) this.attack(arm);
    else if (!isGearRef(this.inventory.selectedStack?.id)) this.placeBlock();
  }

  /** 고른 칸의 포션을 마신다(휴대폰에서 고른 포션 칸을 한 번 더 눌렀을 때). */
  drinkSelectedPotion() {
    const id = this.inventory.selectedStack?.id;
    if (id && isPotion(id) && this.canAct) void this.drinkPotion(id);
  }

  /** 포션 하나를 마신다. 체력과 남은 개수는 서버가 정한다(2026-11-15 사용자 요청). */
  private async drinkPotion(id: PotionId) {
    if (this.down || this.drinking) return;
    if (this.economy.potionCount(id) <= 0) {
      this.notice('포션이 없습니다', '시작마을 상점에서 삽니다.');
      return;
    }
    if (this.me.hp >= this.me.maxHp) {
      this.notice('체력이 가득 찼습니다', '지금은 마실 필요가 없습니다.');
      return;
    }
    this.drinking = true;
    const result = await this.session.usePotion(id);
    this.drinking = false;
    if (typeof result === 'string') {
      if (result === 'none') this.economy.setPotionCount(id, 0);
      if (result === 'fast') this.notice('아직 삼키는 중입니다', '포션은 1초에 하나씩 마십니다.');
      else if (result === 'full') this.notice('체력이 가득 찼습니다', '지금은 마실 필요가 없습니다.');
      else if (result === 'none') this.notice('포션이 없습니다', '시작마을 상점에서 삽니다.');
      else if (result === 'failed') this.notice('마시지 못했습니다', '잠시 후 다시 시도해 주세요.');
      return;
    }
    const myId = this.session.profile.id;
    const healed = result.hp - this.me.hp;
    sound.play('potion');
    this.economy.setPotionCount(id, result.count);
    if (healed > 0) this.tags.float(myId, `+${healed}`, 'heal');
    this.onHp(myId, result.hp, null);
  }

  private notice(title: string, detail: string) {
    if (this.time.now < this.nextNoticeAt) return;
    this.nextNoticeAt = this.time.now + NOTICE_MS;
    sound.play('deny');
    this.hud.toast(title, detail);
  }

  /** 총의 탄창. 처음 들면 가득 차 있고, 재장전이 끝났으면 채운다. 근접 무기는 null이다. */
  private magOf(arm: Arm) {
    const size = this.economy.weapon(arm.kind)?.magazine ?? null;
    if (size === null) return null;
    let mag = this.mags.get(arm.key);
    if (!mag) {
      mag = { left: size, reloadUntil: 0 };
      this.mags.set(arm.key, mag);
    }
    if (mag.reloadUntil && this.time.now >= mag.reloadUntil) {
      mag.left = size;
      mag.reloadUntil = 0;
    }
    return { mag, size };
  }

  /** 재장전을 시작한다. 이미 하는 중이거나 탄이 가득하면 하지 않는다. */
  private reload(arm: Arm) {
    const found = this.magOf(arm);
    if (!found || found.mag.reloadUntil || found.mag.left >= found.size) return false;
    found.mag.reloadUntil = this.time.now + (this.economy.weapon(arm.kind)?.reloadMs ?? 0);
    sound.play('reload_out');
    this.showAmmo();
    return true;
  }

  /** R: 총을 들었으면 재장전, 아니면 가구 돌리기(weapons.md 6장) */
  reloadOrRotate() {
    const arm = this.inventory.selectedArm;
    if (arm && this.magOf(arm)) {
      if (this.canAct) this.reload(arm);
      return;
    }
    this.inventory.rotateSelected();
  }

  /** 화면 아래 든 것 이름 옆에 남은 탄을 쓴다. 쏠 때, 재장전을 시작하고 끝낼 때, 무기를 바꿀 때만 부른다. */
  private showAmmo() {
    const arm = this.armedWith ? this.inventory.selectedArm : null;
    const found = arm ? this.magOf(arm) : null;
    if (!found) {
      this.hud.setAmmo(null);
      return;
    }
    this.hud.setAmmo(found.mag.reloadUntil ? '재장전 중' : `${found.mag.left} / ${found.size}`);
  }

  /** 재장전 원을 캐릭터 옆에 그린다. 진행이 12단계 가운데 다음 단계로 넘어갈 때만 다시 그린다. */
  private updateReload() {
    const arm = this.armedWith ? this.inventory.selectedArm : null;
    const found = arm ? this.magOf(arm) : null;
    const reloading = found?.mag.reloadUntil ? found.mag.reloadUntil : 0;
    if (!reloading) {
      if (this.reloadStep >= 0) {
        // 장전 끝(링을 그리던 중이었음)
        if (found) sound.play('reload_in');
        this.reloadRing?.clear();
        this.reloadStep = -1;
        this.showAmmo();
      }
      return;
    }
    const total = this.economy.weapon(arm!.kind)?.reloadMs ?? 1;
    const done = 1 - (reloading - this.time.now) / total;
    const step = Math.min(RELOAD_RING.steps, Math.max(0, Math.floor(done * RELOAD_RING.steps)));
    if (!this.reloadRing) this.reloadRing = this.add.graphics();
    const { x, y } = this.me.sprite;
    this.reloadRing.setPosition(x + RELOAD_RING.dx, y + RELOAD_RING.dy).setDepth(this.me.sprite.depth + 1);
    if (step === this.reloadStep) return;
    this.reloadStep = step;
    const g = this.reloadRing.clear();
    g.fillStyle(0x1f1a24, 0.75).fillCircle(0, 0, RELOAD_RING.radius + 1);
    g.fillStyle(0xffd84d, 1).slice(0, 0, RELOAD_RING.radius, -Math.PI / 2, -Math.PI / 2 + (step / RELOAD_RING.steps) * Math.PI * 2, false).fillPath();
  }

  /** 무기를 쓴다. to(맵 좌표)가 없으면 가리킨 곳으로 */
  private attack(arm: Arm, to?: Point) {
    if (this.time.now < this.nextShotAt) return;
    const weapon = arm.kind;
    const found = this.magOf(arm);
    if (found) {
      if (found.mag.reloadUntil) return;
      if (found.mag.left <= 0) {
        this.reload(arm);
        return;
      }
    }
    this.stopWork();
    this.hud.onBarUse?.();
    this.nextShotAt = this.time.now + this.economy.cooldownOf(weapon);
    sound.play(weaponSfx(weapon));

    const { x, y } = this.me.position();
    const fromX = x + 0.5;
    const fromY = y + 0.5;
    const w = to ?? this.pointerWorld();
    const aim = this.aimPoint(w.x, w.y, this.world.walkLift(x, y, x, y, 1));
    const dx = aim.gx - fromX;
    const dy = aim.gy - fromY;
    if (dx === 0 && dy === 0) return;

    this.me.face(Math.sign(dx), Math.sign(dy));
    const myId = this.session.profile.id;
    const { melee, auto, range } = WEAPONS[weapon];
    const level = arm.gear?.level ?? 0;
    const gearId = arm.gear?.id ?? null;
    const shot = ++this.shotSeq;
    if (found) {
      found.mag.left--;
      // 탄이 0이 되면 저절로 재장전한다(weapons.md 6장 이펙트 2).
      if (found.mag.left <= 0) this.reload(arm);
      else this.showAmmo();
    }

    // 몬스터를 맞히면 피해를 몬스터 쪽(src/game/monsters.ts)에 넘기고, 사람을 맞히면 서버가 판정한다.
    // 산탄은 한 번 쏜 것에서 같은 사람에게 맞은 알 수를 한 번에 보낸다(서버가 사격 번호로 한 발로 센다).
    const hit = (target: string, pellets = 1) => {
      if (isMonsterTarget(target)) {
        for (let i = 0; i < pellets; i++) this.monsters?.damage(target, this.mine.atk(this.economy.monsterDamage(weapon, level)));
      } else void this.session.hitPlayer(target, weapon, gearId, shot, pellets);
    };
    if (melee) {
      const target = this.slash(myId, this.me, weapon, { x: fromX, y: fromY }, { x: aim.gx, y: aim.gy });
      if (target) hit(target);
    } else {
      const pellets = this.economy.weapon(weapon)?.pellets ?? 1;
      // +30 총은 총구 금빛 터짐과 금빛 총알(weapon-glow.md 13-2). 그 밖은 look이 null이라 지금 총알이다.
      const look = this.me.bulletLook;
      this.me.muzzleFlash();
      if (pellets > 1) {
        const counts = new Map<string, number>();
        let left = pellets;
        const done = () => {
          if (--left > 0) return;
          for (const [target, count] of counts) hit(target, count);
        };
        for (const p of this.fan(weapon, pellets, fromX, fromY, aim.gx, aim.gy)) {
          this.bullets.fire(myId, fromX, fromY, p.x, p.y, range, (target) => counts.set(target, (counts.get(target) ?? 0) + 1), done, look);
        }
      } else {
        const shotAt = this.scatter(weapon, fromX, fromY, aim.gx, aim.gy);
        this.bullets.fire(myId, fromX, fromY, shotAt.x, shotAt.y, range, hit, undefined, look);
      }
    }

    if (!auto || this.shotsFired % BURST === 0) this.session.sendShot(weapon, level, fromX, fromY, aim.gx, aim.gy);
    this.shotsFired++;
  }

  /** 산탄 알들의 목표: 조준한 방향을 가운데로 부채꼴에 고르게 나누고 조금씩 틀어 준다. */
  private fan(weapon: WeaponId, pellets: number, fromX: number, fromY: number, toX: number, toY: number) {
    const width = WEAPONS[weapon].fan ?? 0;
    const center = Math.atan2(toY - fromY, toX - fromX);
    const length = Math.hypot(toX - fromX, toY - fromY);
    return Array.from({ length: pellets }, (_, i) => {
      const angle = center + (pellets > 1 ? (i / (pellets - 1) - 0.5) * width : 0) + (Math.random() - 0.5) * PELLET_JITTER;
      return { x: fromX + Math.cos(angle) * length, y: fromY + Math.sin(angle) * length };
    });
  }

  /** 앞쪽을 베고 맞은 사람의 id를 돌려준다. 다른 플레이어의 공격도 같은 방법으로 보여 준다. */
  private slash(ownerId: string, avatar: Avatar, weapon: WeaponId, from: Tile, to: Tile, holdMs?: number) {
    const start = gridToWorld(from.x, from.y);
    const end = gridToWorld(to.x, to.y);
    avatar.swing(Math.atan2(end.y - start.y, end.x - start.x), holdMs);

    const targets = this.bulletTargets().filter(({ id }) => id !== ownerId);
    const level = this.world.shotLevelAt(Math.floor(from.x), Math.floor(from.y));
    const isSolid = (x: number, y: number) => this.world.blocksShots(x, y, level);
    const { range, arc = 45 } = WEAPONS[weapon];
    const target = meleeTarget(from, to, range, arc, targets, isSolid);
    if (!target) return null;
    this.playHit(target.id, target.x - from.x, target.y - from.y);
    return target.id;
  }

  /** 조준한 방향을 무기의 흩어짐만큼 틀어 준다. */
  private scatter(weapon: WeaponId, fromX: number, fromY: number, toX: number, toY: number) {
    const { spread = 0 } = WEAPONS[weapon];
    const angle = Math.atan2(toY - fromY, toX - fromX) + (Math.random() - 0.5) * spread;
    const length = Math.hypot(toX - fromX, toY - fromY);
    return { x: fromX + Math.cos(angle) * length, y: fromY + Math.sin(angle) * length };
  }

  /** 공격이 날아온 방향으로 맞은 사람을 밀어낸다. 체력은 서버가 따로 처리한다. */
  private playHit(id: string, dx: number, dy: number) {
    if (isMonsterTarget(id)) {
      this.monsters?.flash(id);
      return;
    }
    const avatar = id === this.session.profile.id ? this.me : this.others.get(id);
    if (!avatar) return;
    if (avatar !== this.me) sound.play('hit_other', { at: avatar.tile });
    const v = viewDir(dx, dy);
    const screenX = (v.dx - v.dy) * (TILE_W / 2);
    const screenY = (v.dx + v.dy) * (TILE_H / 2);
    const length = Math.hypot(screenX, screenY);
    if (length > 0) avatar.hitBack(screenX / length, screenY / length);
  }

  private bulletTargets(): BulletTarget[] {
    // 어느 맵에서나 사람과 몬스터 둘 다 맞는다(2026-12-24 사용자 "공격은 모든 공간 어디에서든 다 할 수 있다". 그전에는 던전에서 몬스터만 맞았다).
    const targets: BulletTarget[] = [];
    const add = (id: string, avatar: Avatar) => {
      if (avatar.isDown) return;
      const { x, y } = avatar.position();
      targets.push({ id, x: x + 0.5, y: y + 0.5 });
    };
    add(this.session.profile.id, this.me);
    for (const [id, avatar] of this.others) add(id, avatar);
    if (this.monsters) targets.push(...this.monsters.targets());
    return targets;
  }

  /**
   * 사진관(play/photo.ts)에 넘길 내 캐릭터 그림(2026-12-25): 지금 꾸밈(사람 그림)과 든 것, 펫을 작은 그림 한 장에 그린다(발이 (48, 76)).
   * 보는 쪽은 화면 기준 네 쪽(0 왼쪽 앞, 1 오른쪽 앞, 2 왼쪽 뒤, 3 오른쪽 뒤)이고 방 안의 내 캐릭터도 같이 돈다.
   * 그림은 텍스처의 원본에서 바로 옮긴다(게임 화면을 찍지 않으므로 방의 밤 색이나 가구가 섞이지 않는다).
   */
  private async playPortrait(opts: { pose: string; face: number; pet: boolean }): Promise<HTMLCanvasElement | null> {
    const view = ([[0, 1], [1, 0], [-1, 0], [0, -1]] as const)[opts.face] ?? [0, 1];
    const dir = worldDir(view[0], view[1]);
    const me = this.me;
    if (this.seated || me.moving) return null;
    me.face(dir.dx, dir.dy);
    me.update(0);
    this.session.sendMove(me.tile.x, me.tile.y, 0);
    const body = me.sprite;
    const back = opts.face >= 2;
    const sit = opts.pose === 'sit';
    const frame = sit ? (back ? 'sitFloorBack' : 'sitFloor') : `${back ? 'b' : 'f'}-${opts.pose === 'walk' ? 'walk1' : 'idle0'}`;
    const canvas = document.createElement('canvas');
    canvas.width = 96;
    canvas.height = 88;
    const g = canvas.getContext('2d');
    if (!g) return null;
    g.imageSmoothingEnabled = false;
    const FOOT = { x: 48, y: 76 };
    const put = (key: string, name: string | number, x: number, y: number, ox: number, oy: number, flipX: boolean, flipY = false, rot = 0, scale = 1) => {
      const f = this.textures.getFrame(key, name);
      const src = f?.source.image as CanvasImageSource | undefined;
      if (!f || !src || !(src instanceof HTMLImageElement || src instanceof HTMLCanvasElement || (typeof ImageBitmap !== 'undefined' && src instanceof ImageBitmap))) return false;
      g.save();
      g.translate(Math.round(x), Math.round(y));
      g.rotate(rot);
      g.scale((flipX ? -1 : 1) * scale, (flipY ? -1 : 1) * scale);
      g.drawImage(src, f.cutX, f.cutY, f.cutWidth, f.cutHeight, -ox * f.cutWidth, -oy * f.cutHeight, f.cutWidth, f.cutHeight);
      g.restore();
      return true;
    };
    g.fillStyle = 'rgb(0 0 0 / 22%)';
    g.beginPath();
    g.ellipse(FOOT.x, FOOT.y, sit ? 12 : 9, sit ? 4 : 3, 0, 0, Math.PI * 2);
    g.fill();
    // 든 것(무기, 횃불 등)은 서 있는 지금 모습에서 몸과의 거리 그대로 옮긴다. 앉으면 게임처럼 들지 않는다.
    const parts = sit
      ? []
      : me.turnParts().filter((part): part is Phaser.GameObjects.Image => part instanceof Phaser.GameObjects.Image && part !== body && part.visible && part.alpha > 0 && part.texture.key !== 'jump-shadow');
    const drawPart = (part: Phaser.GameObjects.Image) =>
      put(part.texture.key, part.frame.name, FOOT.x + part.x - body.x, FOOT.y + part.y - body.y, part.originX, part.originY, part.flipX, part.flipY, part.rotation, part.scaleX);
    for (const part of parts) if (part.depth < body.depth) drawPart(part);
    const ok = sit ? put(body.texture.key, frame, FOOT.x, FOOT.y, 0.5, 0.85, body.flipX) : put(body.texture.key, frame, FOOT.x, FOOT.y, body.originX, body.originY, body.flipX);
    if (!ok) return null;
    for (const part of parts) if (part.depth >= body.depth) drawPart(part);
    const pet = opts.pet ? me.pet?.image : null;
    if (pet) put(pet.texture.key, pet.frame.name, FOOT.x + (body.flipX ? -22 : 22), FOOT.y + 2, pet.originX, pet.originY, body.flipX);
    return canvas;
  }

  /**
   * 동료 원정 입구(2026-12-26, 2026-12-28에 깃발에서 야영지로): 서버 설정이 켜져 있을 때만 모험하기 길가에 세운다.
   * 설정과 코드(tripCamp.ts), 그림은 맵에 들어온 뒤에 받아 첫 접속을 늦추지 않는다.
   */
  private async raiseTripGate() {
    const world = this.world;
    if (!(await tripOn())) return;
    const camp = await import('./tripCamp');
    await camp.readyCamp();
    if (this.world !== world) return;
    camp.layCamp({
      scene: this,
      lights: this.glows,
      clear: (key) => void this.dropTownDecor(key),
      block: (x, y, walk) => world.block(x, y, walk),
      prop: (spot) => void this.showTurnProp(spot),
      item: (name, x, y) => {
        const image = this.addSprite(name, x, y);
        this.turnRigs.set(image, () => ({ kind: 'stand', obj: image, at: tileCenter(x, y) }));
        this.viewRelayout.push(() => {
          const at = this.standPoint(x, y);
          image.setPosition(at.x, at.y).setDepth(depthOf(x, y));
        });
      },
      texture: (name) => this.spriteTexture(name),
      frames: (art) => this.ensureFrames(art),
      own: (image, at) => {
        this.mapImages.push(image);
        this.turnRigs.set(image, () => ({ kind: 'stand', obj: image, at: at() }));
      },
      onTurn: (redo) => void this.viewRelayout.push(redo),
    });
    if (SNOW_MAPS.has(DEFAULT_MAP)) this.capSnow(false);
    void camp.campers(this.outs).then((specs) => {
      if (this.world === world) this.npcs.join(DEFAULT_MAP, specs);
    });
    // 야영지가 서기 전에 그 자리에 서 있던 사람은 돌문 앞으로 나온다.
    const here = this.me.tile;
    if (!world.isWalkable(here.x, here.y)) {
      this.clearRoute();
      this.me.teleport({ x: 53, y: 49 });
      this.session.sendMove(53, 49, 0);
    }
    // 처음 누른 한 번만 판을 부른다. 기다리다 다시 누르면 그 부름에 모닥불만 새로 붙인다.
    const run = async () => {
      if (this.openingTrip?.hold) return;
      const pending = this.openingTrip;
      const hold = camp.waitForTrip(document.getElementById('hud')!);
      const late = window.setTimeout(() => {
        if (this.openingTrip?.hold !== hold) return;
        hold.remove();
        this.openingTrip.hold = null;
        if (this.world === world) this.hud.toast('연결이 늦습니다. 잠시 뒤 다시 눌러 주세요.');
      }, 12_000);
      this.openingTrip = { hold, late };
      if (pending) return;

      let opened: boolean;
      try {
        const plain = await this.readyPlain();
        const road = this.readyRoad().then((r) => r.gate());
        opened = await plain.gate(road);
      } catch {
        if (this.world === world) this.hud.toast('서버에 닿지 못했습니다');
        return;
      } finally {
        window.clearTimeout(this.openingTrip.late);
        this.openingTrip.hold?.remove();
        this.openingTrip = null;
      }
      // 평원 설정이 꺼져 있으면 예전 원정 창을 연다.
      if (!opened && this.world === world && this.canAct) this.plays.show(camp.CAMP_SPOTS[0]);
    };
    for (const spot of camp.CAMP_SPOTS) this.plays.add({ ...spot, run });
    this.campGate = { world, open: run };
    world.setPortals([...world.portals, OLD_ADVENTURE_PORTAL]);
    const old = this.addPortalSprite(OLD_ADVENTURE_PORTAL);
    this.portalSprites.push(old);
    this.keepClear.add(old.image);
    if (viewTurn() === 3) this.keepViewClear();
  }

  /** 마을을 나갔다 들어와도 첫 부름과 그 위에 다시 띄운 모닥불을 함께 정리한다. */
  private openingTrip: { hold: HTMLElement | null; late: number } | null = null;

  /** 야영지가 선 시작마을과 그 돌문을 여는 일. 길 끝의 '모험하기' 포탈도 이것을 부른다 */
  private campGate: { world: World; open: () => void } | null = null;
  /** 시작마을에 들어와 야영지를 세우는 중인 일. 원정이 꺼져 있으면 아무것도 세우지 않고 끝난다 */
  private campComing: Promise<void> | null = null;

  /** 길 끝의 '모험하기': 동료 원정이다. 원정이 꺼져 있으면 예전 모험이고, 야영지가 아직 서는 중이면 다 선 뒤에 연다(예전 모험은 야영지의 포탈, portal.old) */
  private openRoadEnd() {
    const { world } = this;
    const open = () => {
      if (this.campGate?.world === world) this.campGate.open();
      else void this.adventureWindow.open();
    };
    if (!this.campComing || this.campGate?.world === world) return open();
    const { x, y } = this.me.tile;
    void this.campComing.catch(() => undefined).then(() => {
      if (this.world === world && this.canAct && this.me.tile.x === x && this.me.tile.y === y) open();
    });
  }

  // ───────── 평원 여정(2026-12-27, plainTrip.ts) ─────────

  /** 평원에 들어가거나 깃발을 쓸 때 처음 읽는다 */
  private plain: PlainTrip | null = null;
  /** 이 맵의 빛버섯 그림(칸 x * 1000 + y)과 켜진, 꺼진 텍스처 */
  private readonly caps = new Map<number, CapArt>();
  private plainReady: Promise<PlainTrip> | null = null;

  private readyPlain(): Promise<PlainTrip> {
    this.plainReady ??= import('./plainTrip').then(
      ({ PlainTrip }) =>
        (this.plain = new PlainTrip(this.tripHost())),
      (e: unknown) => {
        this.plainReady = null;
        throw e;
      },
    );
    return this.plainReady;
  }

  /** 갈림길 한 판(runTrip.ts): 작은 맵에 들어가거나 깃발을 쓸 때 처음 읽는다 */
  private road: RunTrip | null = null;
  private roadReady: Promise<RunTrip> | null = null;
  private readyRoad(): Promise<RunTrip> {
    this.roadReady ??= import('./runTrip').then(
      ({ RunTrip }) =>
        (this.road = new RunTrip({
          ...this.tripHost(),
          story: (moment, voyage, saved) => this.storyAt(moment, voyage, saved),
          lamp: (at, head = 33) => this.glows.addSteady('between-lantern', { ...GLOW_LOOKS.marsh_lantern, pool: 89, halo: 32, head }, at),
          swift: (to, arrival, done) => this.travel(to, done, arrival, false, true),
          prepare: (ids) => this.prepareMaps(ids),
          face: (dx, dy) => this.me.face(dx, dy),
          self: () => this.me,
          figure: () => this.me.sprite,
          ask: (title, yes, act) => confirmHillReturn(document.getElementById('hud')!, act, title, yes),
          prop: (x, y) => this.runProps.get(`${x},${y}`),
          tree: (x, y) => this.runTrees.get(`${x},${y}`),
          keepClear: (boxes) => {
            if (boxes !== undefined) this.clearBoxes = boxes;
            this.keepViewClear();
          },
          texture: (name) => this.spriteTexture(name),
          walkTo: (tile) => {
            // 건너편에 닿아 가던 길을 잇는 것이면 누른 몬스터도 이어서 따라간다
            const at = this.chased?.at;
            const mob = at && at.x === tile.x && at.y === tile.y ? this.mobGoal : null;
            this.walkTo(tile);
            this.mobGoal = mob;
          },
          mates: () => this.mates.mine(this.session.profile.id),
          seat: (avatar, face) => this.runSeat(avatar, face),
          say: (who, text, ms) => this.tags.say(this.crewTag(who), text, ms),
          float: (who, text, kind) => this.tags.float(this.crewTag(who), text, kind),
          shake: (ms, power) => void this.cameras.main.shake(ms, power),
          ash: (step) => {
            for (const one of [this.me, ...this.mates.mine(this.session.profile.id).map((mate) => mate.avatar)]) this.ashen.add(one);
            for (const one of this.ashen) one.setAsh(step);
            if (!step) this.ashen.clear();
          },
          warmAsh: () => this.me.warmAsh() || this.mates.mine(this.session.profile.id).some((mate) => mate.avatar.warmAsh()),
          tread: (slow) => void (this.treadSlow = slow),
          petWait: (at) => void (this.me.petSpot = at),
          look: (dx, dy) => this.cameras.main.setFollowOffset(dx, dy),
          held: () => this.turnHold !== null,
          letGo: () => {
            if (!this.turnHold || this.turnMotion.busy) return null;
            const from = { x: this.turnFocus.x - this.me.focus.x, y: this.turnFocus.y - this.me.focus.y };
            this.releaseTurnCamera();
            return from;
          },
          gale: this.gale,
          leap: (to, ms) => this.glideTo(to, ms, false, true),
          drift: (to, ms) => this.glideTo(to, ms, false, false, true),
          slip: (to, ms, round) => {
            this.clearRoute();
            this.glideTo(to, ms, true, false, false, true);
            const [first] = this.mates.mine(this.session.profile.id);
            first?.detour(round(first.avatar.tile));
            if (this.me.pet) this.me.pet.detour(round(this.me.pet.cell));
          },
          stand: (tile, [dx, dy]) => {
            this.clearRoute();
            this.me.teleport(tile);
            this.me.face(dx, dy);
            this.session.sendMove(tile.x, tile.y, 0);
            this.drawRange();
            for (const mate of this.mates.mine(this.session.profile.id)) mate.beside();
          },
        })),
      (e: unknown) => {
        this.roadReady = null;
        throw e;
      },
    );
    return this.roadReady;
  }

  /** 갈림길의 작은 맵에 선 물건들(칸 'x,y'는 자료의 위쪽 귀퉁이). 상자를 열고 바위를 치울 때 쓴다 */
  private readonly runProps = new Map<string, RunProp>();
  /** 갈림길의 작은 맵에 선 한 칸 소품의 그림(칸 'x,y'). 징검돌을 가라앉힐 때 쓴다 */
  private readonly runTrees = new Map<string, Phaser.GameObjects.Image>();
  /** 갈림길의 보물상자가 선 자리들(월드 px). 덮는 소품을 비치게 둔다(keepViewClear) */
  private clearBoxes: (() => readonly { x: number; y: number; w: number; h: number; depth: number }[]) | null = null;
  private showRunProp(building: Building) {
    const spot = { ...building };
    let gone = false;
    let big = 1;
    const { strips, relay } = this.showTurnProp(spot, [], () => gone, () => big);
    this.runProps.set(`${spot.x},${spot.y}`, {
      images: () => strips,
      relay,
      art: (name) => {
        gone = name === null;
        if (name) spot.sprite = name;
        relay();
      },
      grow: (to) => {
        big = to;
        relay();
      },
    });
  }

  /** 갈림길의 동료(이름)나 나('me')의 이름표 */
  private crewTag(who: string) {
    const { id } = this.session.profile;
    return who === 'me' ? id : (this.mates.mine(id).find((mate) => mate.note.id === who)?.tag ?? id);
  }

  /** 쉼터의 통나무에 앉은 모습. face는 바라보는 칸 방향이고 화면을 돌리면 다시 부른다 */
  private runSeat(avatar: Avatar, face: readonly [number, number]) {
    const { x, y } = avatar.tile;
    const view = viewDir(face[0], face[1]);
    const back = view.dx < 0 || view.dy < 0;
    const flip = view.dx > 0 || view.dy < 0;
    const frame = back ? 'sitBack' : 'sit';
    const { w, h, ax, ay } = lookBody().frames[frame];
    const at = gridToWorld(x + 0.5, y + 0.5);
    avatar.setPosture({ kind: 'sit', frame, x: Math.round(at.x), y: Math.round(at.y - this.world.groundLift(x, y) - RUN_LOG_H), originX: (flip ? w - ax : ax) / w, originY: ay / h, flip, depth: depthOf(x, y) + (back ? -0.5 : 0.6) });
  }

  /** 지금 맵의 원정: 걷는 여정이나 갈림길 */
  private get trip(): PlainTrip | RunTrip | null {
    return isPlainMap(this.mapId) ? this.plain : isRunMap(this.mapId) ? this.road : null;
  }

  private tripHost(): PlainHost {
    return {
      scene: this,
      root: () => document.getElementById('hud')!,
      world: () => this.world,
      map: () => this.mapId,
      tile: () => this.me.tile,
      at: () => this.me.position(),
      free: () => this.canAct && !document.hidden,
      cover: (on) => this.cameras.main.setVisible(!on),
      shade: () => daylightShade(this.dayPhase),
      halt: () => {
        this.clearRoute();
        this.mobGoal = null;
        this.stick?.drop();
        this.keys.releaseDirections();
      },
      travel: (to, arrival, done) => this.travel(to, done, arrival),
      saved: () => this.session.flush(),
      addUse: (spot) => this.plays.add(spot),
      turning: (obj, at) => void this.turnRigs.set(obj, () => ({ kind: 'stand', obj, at })),
      still: (obj) => void this.turnRigs.delete(obj),
      onTurn: (redo) => void this.viewRelayout.push(redo),
      partyChanged: () => {
        this.showMyMate();
        this.refreshOuts();
        this.session.tellState();
      },
      affinityChanged: () => void this.affinity.load(),
      linksChanged: () => this.relinkMap(),
      crew: () => [this.me.tile, ...this.mates.mine(this.session.profile.id).map((mate) => mate.avatar.tile)],
      body: () => ({ moving: this.me.moving, gliding: this.me.gliding, progress: this.me.progress, ready: !this.me.jumping && !this.seated && !this.turnPending }),
      glide: (to, ms, flat) => this.glideTo(to, ms, flat),
      cap: (x, y) => this.caps.get(x * 1000 + y),
      light: (x, y, power) => this.glows.setPower(x, y, power),
      fighting: (on) => this.session.sendFight(on),
      toast: (text) => void this.hud.toast(text),
      tell: (scene) =>
        new Promise((closed) => {
          const root = document.getElementById('hud');
          if (!root) return closed(null);
          openHeartReplay(root, scene, {
            camp: true,
            skip: true,
            late: true,
            me: this.session.profile.nickname,
            slot: scene.slot === 'any' ? heartBook.slotNow() : scene.slot,
            portraitOf: chapterPortrait,
            fond: (id) => fondOf(id)(),
            closed,
          });
        }),
    };
  }

  /** 체력이 0이 되면 잠시 뒤 포탈 앞에서 다시 시작한다. */
  private goDown() {
    if (this.down) return;
    this.down = true;
    this.transit.drop();
    this.plays.shut();
    this.stopWork();
    this.dropSeat();
    this.clearRoute();
    sound.play('down');
    this.hud.showDown(true);
    this.time.delayedCall(RESPAWN_MS, () => void this.respawn());
  }

  private async respawn() {
    if (!(await this.session.respawn())) {
      this.time.delayedCall(RESPAWN_RETRY_MS, () => void this.respawn());
      return;
    }
    // 광산에서 쓰러졌으면 채석장 입구에서 일어난다(game/mine.ts).
    if (this.mapId === 'mine') {
      this.setMyHp(this.me.maxHp);
      this.down = false;
      sound.play('respawn');
      this.hud.showDown(false);
      void this.mine.out();
      return;
    }
    const tile = respawnTile(this.mapId);
    this.me.teleport(tile);
    this.setMyHp(this.me.maxHp);
    this.down = false;
    sound.play('respawn');
    this.hud.showDown(false);
    this.drawRange();
    this.session.sendMove(tile.x, tile.y, 0);
    this.session.saveLater(tile);
  }

  private setMyHp(hp: number) {
    this.me.setHp(hp);
    this.hud.setHp(hp, this.me.maxHp);
    this.tags.setHp(this.session.profile.id, hp, this.me.maxHp);
    this.session.refreshPresence();
    if (hp <= 0) this.goDown();
  }

  /**
   * 칸 (x, y)에 쌓인 블록 더미가 화면의 (wx, wy)를 덮는지. 더미 높이는 그 칸 맨 위에 다음 것이 설 높이(아래 것들의 윗면 합,
   * 덮은 칸은 가구 윗면)이고 상자 한 층보다 낮게 잡지 않는다. 바닥 타일·얇은 깔개만 깔린 칸은 바닥 마름모만 본다.
   */
  private hitsCube(x: number, y: number, wx: number, wy: number) {
    const c = tileCenter(x, y);
    const across = Math.abs(wx - c.x) / (TILE_W / 2);
    if (across > 1) return false;
    const half = (1 - across) * (TILE_H / 2);
    const ground = this.world.groundLift(x, y);
    const dy = wy - c.y + ground;
    const flat = this.world.isFlatStack(x, y) && !this.world.ownerOf(x, y);
    // 놓는 벽·문·창문은 그 벽 높이까지 본다(높은 벽 76).
    const wall = flat ? null : this.placedWallAt(x, y);
    const base = this.world.supportOf(x, y, this.world.heightAt(x, y), true).lift - ground;
    const height = flat ? base : Math.max(BLOCK_HEIGHT, this.world.supportOf(x, y, this.world.heightAt(x, y)).lift - ground, wall ? this.wallHeightAt(x, y) : 0);
    return dy <= half && dy >= -half - height;
  }

  /** 인터페이스를 숨겼는지(U, main.ts). 숨긴 동안은 설치 미리보기·손 닿는 범위 테두리도 그리지 않는다. */
  private uiHidden = false;

  /** 인터페이스 숨기기(U, 왼쪽 위 단추): 게임 위에 그리는 손 닿는 범위·설치 미리보기와 포탈 빛기둥(2026-12-27 사용자)도 숨기고, 다시 보일 때 되살린다. */
  setUiHidden(hidden: boolean) {
    this.uiHidden = hidden;
    this.range.setVisible(!hidden);
    if (this.world.map.hill) this.drawRange();
    this.marker.setVisible(!hidden);
    if (hidden) this.ghost.setVisible(false);
    for (const { image } of this.portalSprites) image.setVisible(!hidden);
    this.pressMarks?.show(!hidden);
    this.plain?.showTags(!hidden);
    this.road?.showTags(!hidden);
  }

  private updateHover() {
    // 휴대폰에는 마우스 커서가 없으므로 설치 미리보기를 띄우지 않는다. 인터페이스를 숨겼을 때도 띄우지 않는다.
    if (this.hud.isOpen || this.input.activePointer.wasTouch || this.uiHidden || (this.eventRoom && anyModalOpen())) {
      if (this.npcHover) {
        this.npcHover = false;
        this.input.setDefaultCursor('');
      }
      this.hoveredBlock = this.hoveredGround = this.hoveredWall = this.hoveredCeil = this.hoveredDecor = null;
      this.ghost.setVisible(false);
      this.marker.clear();
      this.groundUi.setTip(null);
      return;
    }

    const w = this.pointerWorld();
    // NPC 위에서는 손가락 커서이고 설치 미리보기를 띄우지 않는다(누르면 말을 건다, 2026-11-28). 커서는 바뀔 때만 바꾼다.
    const overNpc = this.npcs.hit(w.x, w.y) !== undefined || this.residents.hit(w.x, w.y) !== undefined || (this.myMate.note !== null && !this.trip?.mate && this.mates.hit(this.session.profile.id, w.x, w.y) !== null);
    if (overNpc !== this.npcHover) {
      this.npcHover = overNpc;
      this.input.setDefaultCursor(overNpc ? 'pointer' : '');
    }
    if (overNpc) {
      this.hoveredBlock = this.hoveredGround = this.hoveredWall = this.hoveredCeil = this.hoveredDecor = null;
      this.ghost.setVisible(false);
      this.marker.clear();
      this.groundUi.setTip(null);
      return;
    }
    this.pointAt(w.x, w.y);
    this.drawHover();
    this.updateGoldTip();
    // 놓을 자리를 고르는 동안(미리보기를 옮기는 동안)에는 펴진 아래 막대가 접히지 않는다.
    const { x, y } = this.input.activePointer;
    if (this.ghost.visible && (x !== this.aimAt.x || y !== this.aimAt.y)) {
      this.aimAt = { x, y };
      this.hud.onBarKeep?.();
    }
  }

  private aimAt = { x: -1, y: -1 };

  /** 땅의 골드에 마우스를 올리면 커서 옆에 액수를 띄운다(2026-11-13 사용자 요청 "호버 시 100G처럼"). */
  private updateGoldTip() {
    const tile = this.canAct ? this.hoveredGround : null;
    const gold = tile ? this.drops.at(tile.x, tile.y).find((item) => item.amount !== null) : undefined;
    const pointer = this.input.activePointer;
    const text = gold ? goldText(gold.amount!) : tile ? this.plotTip(tile.x, tile.y) : null;
    this.groundUi.setTip(text, pointer.x, pointer.y);
  }

  /** 다음에 안내를 다시 볼 때와, 마지막으로 본 칸·방향(움직이는 사람이 있어 자리가 그대로여도 USE_HINT_MS마다 본다) */
  private useHintAt = 0;
  private useHintSpot = -1;

  /**
   * 지금 F로 할 수 있는 일을 화면에 띄운다(2026-12-27 사용자 "상호작용이 가능한 사람이 되면 말걸기 이런식으로 상호작용키가 뜨도록"). 발밑에 주울 것이 있으면
   * 그것이 먼저이고, 여럿이면 맨 나중에 놓인 것부터 줍는다. 주울 것을 띄웠으면 true
   */
  private updateUseHint(time: number) {
    const items = this.traveling || this.down || this.me.moving || this.transit.locked || this.riverPlay.hint() !== undefined ? [] : this.drops.at(this.me.tile.x, this.me.tile.y);
    this.updateMemoPeek(items);
    const [top] = items;
    if (!top) {
      const { tile, gridFacing } = this.me;
      const spot = (tile.x * 1000 + tile.y) * 9 + (gridFacing.dx + 1) * 3 + gridFacing.dy + 1;
      if (time < this.useHintAt && spot === this.useHintSpot) return false;
      this.useHintAt = time + USE_HINT_MS;
      this.useHintSpot = spot;
      const use = this.nextUse();
      // 문이나 포탈 앞에 귀띔이 겹쳐 있으면 지나가는 것이 큰 단추이고, 귀띔은 작은 단추로 함께 보인다
      if (this.mine.inside) this.groundUi.setHint(use, use && use !== DIG && this.mine.beside ? DIG : null);
      else this.groundUi.setHint(use, use && use !== LOOK && !this.storyWalking && this.lookHere() && (this.storyPlace || this.storyRoad || this.eventRoom?.greeting || this.landmarkDoor() || this.wayBeside()) ? LOOK : null);
      return false;
    }
    this.useHintAt = 0;
    const what = top.stuff
      ? `${this.stuffName(top.stuff.id, top.stuff.grade)} ${top.stuff.count.toLocaleString()}개`
      : top.amount === null
        ? '메모'
        : goldText(top.amount);
    this.groundUi.setHint(`줍기 · ${items.length > 1 ? `${what} 외 ${items.length - 1}개` : what}`);
    return true;
  }

  /**
   * 지금 F를 누르면 할 일의 이름. advancePlayer의 F 줄과 같은 차례로 보되 아무것도 바꾸지 않는다. 할 일이 없거나 보일 말이 없으면 null
   * (작물 곁은 안내 창이 따로 있고, 하던 일을 멈추는 F는 알리지 않는다). 도우미는 할 일이 없으면 undefined, F를 받지만 보일 말이 없으면 ''를 준다.
   */
  private nextUse(): string | null {
    if (this.uiHidden || !this.canAct || this.doorPass || this.fishing.locked) return null;
    if (this.transit.locked) return !this.transit.viewing && this.transit.canGetOff ? '내리기' : null;
    const river = this.riverPlay.hint();
    if (river !== undefined) return river || null;
    if (this.storyComing()) return null;
    const story = this.storyUse();
    if (this.storyWalking) return story ?? null;
    if (story && this.storyBeforeDoor) return story;
    const door = this.landmarkDoor();
    if (door) return this.exitDoor?.portals.includes(door) ? '나가기' : '들어가기';
    if (story && this.storyFirst) return story;
    const greeting = this.eventRoom?.greeting;
    if (greeting) return greeting;
    const way = this.wayBeside();
    if (way) return `${josaRo(portalName(way))} 가기`;
    const look = this.looks?.hint(this.me.tile);
    if (look) return look;
    const event = this.eventRoom?.hint();
    if (event) return event;
    const npc = this.npcToTalk();
    if (npc) return `말걸기 · ${npc.spec.name}`;
    const { x, y } = this.me.tile;
    if (this.mapId === 'campfire' && isFuelTile(x, y)) return this.fuelBusy || this.time.now - this.lastFuelAt < FUEL_GAP_MS ? null : '장작 넣기';
    if (this.cookWindow && cookPlaceAt(this.mapId, x, y)) return '요리하기';
    if (this.ranch) return this.ranch.hint(this.me.tile);
    if (this.farm && this.farmTarget()) return null;
    return (
      this.personNear(true)?.hint ??
      (this.treeNear() ? '트리 꾸미기' : undefined) ??
      this.plays.seatHint() ??
      this.furnitureHint() ??
      this.greetHint() ??
      this.mine.hint() ??
      (this.workStartedAt === null ? this.fishing.hint() : undefined) ??
      this.transit.hint() ??
      this.sights.hint() ??
      this.barnGap.hint() ??
      this.plays.hint() ??
      this.personNear(false)?.hint ??
      this.workHint() ??
      story ??
      ''
    ) || null;
  }

  /** 여기서 귀띔을 들을 수 있는지: 건물 앞이나 방 안의 숨은 것 */
  private lookHere() {
    return !!this.looks?.hint(this.me.tile) || !!this.eventRoom?.canLook();
  }

  /** 귀띔이 겹친 자리에서 한 칸 옆의 포탈이나 층계. 귀띔이 없으면 밟아서 가므로 단추를 띄우지 않는다 */
  private wayBeside() {
    if (this.me.moving || !this.portalSprites.length || !this.lookHere()) return undefined;
    const { tile } = this.me;
    return this.portalSprites.find(({ portal: { x, y, to }, exit }) => !exit && Object.hasOwn(MAPS, to) && Math.max(Math.abs(x - tile.x), Math.abs(y - tile.y)) === 1 && this.world.canWalk(tile, x - tile.x, y - tile.y))?.portal;
  }

  private wayKey() {
    const way = this.wayBeside();
    if (!way) return false;
    this.dropGoals();
    this.walkTo(way);
    return true;
  }

  /** 하던 이야기의 다음 일의 이름. 앉아 있으면 일어나는 것이 먼저다 */
  private storyUse() {
    if (this.storyRoad && !this.seated) return this.storyRoad.label;
    if (this.storyJob && !this.seated) return this.storyJob.busy ? undefined : this.storyJob.button;
    const place = this.seated ? undefined : this.storyPlace;
    if (!place) return undefined;
    if (this.atStoryGate) return PLAY_HINTS.trip;
    if (place.id.startsWith('journey:')) {
      const step = this.currentStep;
      if (!step || this.goalOf(step) !== step.place) return '찾아가기';
      if (step.kind === 'hand' || step.kind === 'view') return step.ready && step.hand?.button ? step.hand.button : '말 걸기';
      if (this.farFrom(place)) {
        // 싸울 자리에는 아직 아무도 서 있지 않다
        if (step.kind === 'fight' && !step.place.spot) return '찾아가기';
        const who = step.place.npc;
        const name = who ? this.npcs.all.find(({ spec }) => spec.id === who || talkId(spec.id) === who)?.spec.name : calledName(step);
        return name && name !== UNNAMED ? `${name}에게 가기` : '찾아가기';
      }
      return step.ready && step.kind === 'fetch' && step.goals.some(goal => goal.kind !== 'hunt') ? '건네기' : '말 걸기';
    }
    const trail = this.trailFirst && !this.trailStory ? this.trail : undefined;
    if (trail) {
      const { who, name, journey } = trail;
      if (who) return `${name}에게 가기`;
      if (!journey) return `${josaRo(name)} 가기`;
      if (trail.place) return `${josaRo(trail.place.name)} 가기`;
      const target = this.goalOf(journey);
      return this.meetLabel(journey, target) ?? (isMapId(target.map) ? this.roadLabel(target.map) : '찾아가기');
    }
    const next = this.eventRoom?.next();
    if (next) return next.talk && this.farFrom(place) ? next.todo?.replace(/ 말 걸기$/, ' 가기') ?? '찾아가기' : next.verb;
    const map = place.id.startsWith('door:') ? place.id.slice(5) : '';
    return Object.hasOwn(MAPS, map) ? `${josaRo(MAPS[map as MapId].name)} 가기` : undefined;
  }

  private farFrom({ x, y, foot }: Press) {
    const { tile } = this.me;
    const near = (at: Tile, n: number) => Math.max(Math.abs(at.x - tile.x), Math.abs(at.y - tile.y)) <= n;
    return !near({ x, y }, 2) && !(foot && near(foot, 1));
  }

  /** 이야기의 방, 또는 지금 가는 이야기의 건물이 선 맵: 다음 일이 옆 사람 보기 같은 다른 할 일보다 먼저다 */
  private get storyFirst() {
    return !!this.eventRoom || this.trailStory;
  }

  /** 막 사이에는 새 느낌표를 받기 전에 이전 물건의 단추를 꺼내지 않는다. */
  private changingAct = false;

  /** 방 안의 할 일과 바깥의 여정 목적지에서는 문보다 다음 일이 먼저다. */
  private get storyBeforeDoor() {
    // 바위 옆의 캐기는 광산 밖으로 가라는 단추에 밀리지 않는다
    if (this.storyJob) return !!this.storyJob.first;
    if (this.atStoryGate) return true;
    if (this.mine.beside) return false;
    if (this.jobTile === `${this.mapId}:${this.me.tile.x},${this.me.tile.y}`) return true;
    // 밭에서 그 칸에 할 일이 없으면 다음 갈 곳을 보인다
    const plot = this.farm && this.farmTarget();
    if (plot && !plotAction(this.farmSituation(plot).situation)) return true;
    if (this.storyRoad || this.eventRoom || (this.justCame && (this.trail || this.storyFirst))) return true;
    const place = this.storyPlace;
    return !!place?.id.startsWith('journey:') && !!place.foot &&
      place.foot.x === this.me.tile.x && place.foot.y === this.me.tile.y;
  }

  /** 이 맵에 들어온 뒤 아직 한 칸도 걷지 않았다. 들어선 자리는 늘 문 앞이라, 그동안은 나가기보다 이야기의 다음 일이 먼저다 */
  private justCame = true;
  private cameAt = 0;
  /** 들어와서 처음 멈춰 선 칸. 문에서 걸어 나오는 것은 걸은 것으로 치지 않는다 */
  private cameTile?: Tile;

  private seeEntry() {
    const { tile, moving } = this.me;
    if (this.cameTile) this.justCame = this.cameTile.x === tile.x && this.cameTile.y === tile.y;
    else if (!moving) this.cameTile = { x: tile.x, y: tile.y };
  }

  /** 방에 막 들어서서 이야기의 다음 자리를 받는 중이다. 오래 걸리면 기다리지 않는다 */
  private storyComing() {
    if (this.changingAct || this.eventRoom?.turning) return true;
    return this.justCame && !this.storyPlace && performance.now() - this.cameAt < STORY_WAIT_MS && isLandmarkRoom(this.mapId) && (!!this.roomStep() || !!storyTaskAt(this.mapId));
  }

  /** F: 이야기의 방에서는 늘 다음 일이 먼저다. 밖에서는 다른 할 일이 없을 때만 한다 */
  private storyKeyPress(first: boolean | 'door') {
    if (first === 'door' ? !this.storyBeforeDoor : first !== this.storyFirst) return false;
    if (!this.storyUse()) return false;
    this.goStory();
    return true;
  }

  /**
   * 작물 곁 안내 창과 F가 다룰 칸(docs/balance/farm.md 9.3): (PC) 마우스로 가리킨 손 닿는 칸, 발밑 칸, 바라보는 앞 칸 차례로 보고
   * 작물이 있거나(누구 것이든) 내 빈 땅인 첫 칸. 없으면 null
   */
  private farmTarget(): Plot | null {
    const farm = this.farm;
    if (!farm) return null;
    const myId = this.session.profile.id;
    const hovered = this.hoveredGround ?? this.hoveredBlock;
    if (hovered && inBuildReach(this.me.tile, hovered)) {
      const plot = farm.at(hovered.x, hovered.y);
      if (showsCard(plot, myId)) return plot;
    }
    const { x, y } = this.me.tile;
    const under = farm.at(x, y);
    if (showsCard(under, myId)) return under;
    const ahead = farm.at(x + this.lastDir.dx, y + this.lastDir.dy);
    return showsCard(ahead, myId) ? ahead : null;
  }

  /** 이 작물에 내가 다시 칭찬·비난할 수 있는 시각(ms). 모르거나 그 칸에 새로 심었으면 undefined(매 프레임 불러도 새 값을 만들지 않는다) */
  private voteNextOf(plot: Plot) {
    const known = this.voteNext.get(plot.x + plot.y * 1000);
    return known && known.at === plot.plantedAt ? known.next : undefined;
  }

  private setVoteNext(plot: Plot, next: number) {
    if (plot.plantedAt !== null) this.voteNext.set(plot.x + plot.y * 1000, { at: plot.plantedAt, next });
  }

  /** 안내 창 글을 만들 칸 상태. seedId는 단축키 칸에서 고른 씨앗(안 골랐으면 null) */
  private farmSituation(plot: Plot, now = Date.now()) {
    const held = this.inventory.selectedStack?.id ?? null;
    const seedId = held && isSeed(held) ? held : null;
    const situation: PlotSituation = {
      plot,
      crop: plot.crop ? this.farm?.crop(plot.crop) : undefined,
      myId: this.session.profile.id,
      blocked: !!this.world.heightAt(plot.x, plot.y),
      seed: seedId ? { name: itemName(seedId), count: this.economy.seedCount(cropOfSeed(seedId)) } : null,
      voteNext: plot.crop ? (this.voteNextOf(plot) ?? null) : null,
      anySeed: this.economy.ownedSeeds.length > 0,
      now,
    };
    return { situation, seedId };
  }

  /**
   * 작물 곁 안내 창. 서 있을 때만 띄운다(걷는 중, 맵 이동 중, 쓰러짐, 창이 열림, 줍기 안내가 떴으면 숨김).
   * 대상 칸의 Plot 참조, 든 칸, 씨앗 수 판(seedVersion), 블록 유무, 남은 시간과 다음 칭찬 때의 표시 값이 지난번과 같으면
   * 글을 만들지 않는다(매 프레임은 이 비교만).
   */
  private updateFarmPanel(picking: boolean) {
    const plot = !this.farm || picking || this.me.moving || !this.canAct ? null : this.farmTarget();
    if (!plot) {
      this.hideFarmPanel();
      return;
    }
    const held = this.inventory.selectedStack?.id ?? null;
    const seeds = this.economy.seedVersion;
    const blocked = !!this.world.heightAt(plot.x, plot.y);
    const crop = plot.crop ? this.farm!.crop(plot.crop) : undefined;
    const now = Date.now();
    const tick = crop ? leftTick(ripeAt(plot, crop) - now) : 0;
    const next = crop ? this.voteNextOf(plot) : undefined;
    const voteTick = next !== undefined && next > now ? leftTick(next - now) : 0;
    const last = this.farmCard;
    if (last.plot === plot && last.held === held && last.seeds === seeds && last.blocked === blocked && last.tick === tick && last.voteTick === voteTick) return;
    last.plot = plot;
    last.held = held;
    last.seeds = seeds;
    last.blocked = blocked;
    last.tick = tick;
    last.voteTick = voteTick;
    const { situation, seedId } = this.farmSituation(plot, now);
    const action = plotAction(situation);
    const second = plotSecond(situation);
    this.groundUi.farm.set({
      lines: plotCardLines(situation),
      action: action && FARM_DO_LABEL[action],
      second: second && '비난',
      tend: plot.owner === situation.myId ? { canPlant: !!seedId && this.economy.seedCount(cropOfSeed(seedId)) > 0 } : null,
      blameAll: plot.owner !== situation.myId,
      seeds: showsSeeds(situation) ? this.economy.ownedSeeds : null,
      held: seedId ? cropOfSeed(seedId) : null,
    });
  }

  private hideFarmPanel() {
    this.farmCard.plot = null;
    this.groundUi.farm.set(null);
  }

  /**
   * 땅의 메모 위에 서 있으면 맨 나중에 놓인 메모의 쓴 사람과 글을 캐릭터 위에 띄우고, 벗어나면 숨긴다(2026-11-18 사용자 요청).
   * items는 발밑의 것(서 있을 때만, 그리지 않는 칸은 빔). 서 있는 칸이나 그 메모가 바뀔 때만 일하고, 글은 메모마다 한 번 서버에서 받아 다시 쓴다.
   */
  private updateMemoPeek(items: readonly GroundItem[]) {
    const memo = items.find((item) => item.amount === null && !item.stuff);
    const id = memo?.id ?? 0;
    const { x, y } = this.me.tile;
    const peek = this.memoPeek;
    if (peek.id === id && (!id || (peek.x === x && peek.y === y))) return;
    peek.id = id;
    peek.x = x;
    peek.y = y;
    if (!memo) {
      this.groundUi.setPeek(null);
      return;
    }
    const known = this.memoTexts.get(id);
    this.groundUi.setPeek(known ?? null);
    if (known || this.memoReading.has(id)) return;
    this.memoReading.add(id);
    this.memoReads++;
    void this.session.readMemo(id).then((text) => {
      this.memoReading.delete(id);
      // 서버가 거절했으면(이미 주워 갔거나 다른 칸) 남겨 두지 않아 다음에 그 칸에 서면 다시 묻는다.
      if (!text) return;
      this.memoTexts.set(id, text);
      if (this.memoPeek.id === id) this.groundUi.setPeek(text);
    });
  }

  /** 발밑에 주울 것이 있으면 하나 줍는다. 주울 것이 있었으면 true(F로 일을 시작하지 않는다). */
  private tryPickUp() {
    if (this.me.moving) return false;
    const [item] = this.drops.at(this.me.tile.x, this.me.tile.y);
    if (!item) return false;
    if (!this.picking) void this.pickUp(item);
    return true;
  }

  private async pickUp(item: GroundItem) {
    this.picking = true;
    const result = await this.session.pickUp(item.id);
    this.picking = false;
    if (!result.ok) {
      if (result.reason === 'gone') {
        this.drops.remove(item.id);
        this.hud.toast('한발 늦었습니다', '누가 먼저 주워 갔습니다');
      } else {
        this.hud.toast('줍지 못했습니다', '잠시 뒤 다시 해 보세요');
      }
      return;
    }
    this.drops.remove(item.id);
    // 줍기. 골드면 계정 줄 골드가 오르며 gold_get이 따라 난다(Hud).
    sound.play('pickup');
    if (result.kind === 'gold') {
      this.economy.setGold(result.gold);
      this.hud.toast(`${goldText(result.amount)} 줍줍`, '주인은 지금쯤 땅을 치고 있습니다', true);
      return;
    }
    if (result.kind === 'stuff') {
      const { id, grade, count } = result.stuff;
      if (grade) this.economy.setCropCount(id as CropId, grade, result.total, result.totalStack);
      else this.economy.setStashCount(id, result.total);
      this.hud.toast(`${this.stuffName(id, grade)} ${count.toLocaleString()}개를 주웠습니다`);
      return;
    }
    this.groundUi.addHeld(result.memo);
    this.groundUi.showMemo(result.memo, true);
  }

  // 광산은 사람마다 따로이고 층마다 땅이 바뀌므로 바닥에 아무것도 놓지 않는다(아래 넷의 mine.inside).
  /** 0번 메모장: 쪽지를 써서 지금 선 칸에 놓는다(2026-11-13 사용자 요청). */
  private writeMemo() {
    if (!this.canAct) return;
    this.clearRoute();
    this.groundUi.openWriter(async (body) => {
      if (this.traveling || this.down || this.mine.inside) return '지금은 놓을 수 없습니다.';
      const { x, y } = this.me.tile;
      const result = await this.session.dropMemo(body, x, y);
      if (!result.ok) return dropFailText(result.reason);
      this.drops.add(result.item);
      this.hud.toast('쪽지를 놓았습니다', byInput('누군가 F로 주워 읽을 겁니다', '누군가 주워 읽을 겁니다'));
      return null;
    });
  }

  /** 인벤토리의 '버리기': 골드를 지금 선 칸에 떨어뜨린다. 실패하면 까닭 문구 */
  async dropGold(amount: number): Promise<string | null> {
    if (this.traveling || this.down || this.mine.inside) return '지금은 버릴 수 없습니다.';
    const { x, y } = this.me.tile;
    const result = await this.session.dropGold(amount, x, y);
    if (!result.ok) return dropFailText(result.reason);
    sound.play('gold_drop');
    this.economy.setGold(result.gold);
    this.drops.add(result.item);
    this.hud.toast(`${goldText(amount)}를 버렸습니다`, '발밑에서 반짝입니다. 먼저 줍는 사람이 임자');
    return null;
  }

  /** 거둔 작물·붕어·풀을 지금 선 칸에 버린다(2026-11-30 ②, 사용자 "땅에 떨어뜨려 주고받기"). 실패하면 까닭 문구 */
  async dropStuff(stuff: string, grade: Grade | null, count: number, name: string): Promise<string | null> {
    if (this.traveling || this.down || this.mine.inside) return '지금은 버릴 수 없습니다.';
    const { x, y } = this.me.tile;
    const result = await this.session.dropStuff(stuff, grade, count, x, y);
    if (!result.ok) return dropFailText(result.reason);
    sound.play('item_drop');
    if (grade) this.economy.setCropCount(stuff as CropId, grade, result.left, result.leftStack);
    else this.economy.setStashCount(stuff, result.left);
    this.drops.add(result.item);
    this.hud.toast(`${name} ${count.toLocaleString()}개를 버렸습니다`);
    return null;
  }

  /** 땅의 물건 이름: 작물이면 등급과 작물 이름, 붕어·풀이면 자원 이름 */
  private stuffName(id: string, grade: Grade | null) {
    if (grade) return `${GRADE_NAME[grade]}${this.economy.cropInfo(id as CropId)?.name ?? id}`;
    return this.economy.lootItem(id)?.name ?? id;
  }

  /** 주운 메모를 지금 선 칸에 다시 놓는다. 실패하면 까닭 문구 */
  private async placeHeldMemo(memo: HeldMemo): Promise<string | null> {
    if (this.traveling || this.down || this.mine.inside) return '지금은 놓을 수 없습니다.';
    const { x, y } = this.me.tile;
    const result = await this.session.placeMemo(memo.id, x, y);
    if (!result.ok) return dropFailText(result.reason);
    this.groundUi.removeHeld(memo.id);
    this.drops.add(result.item);
    this.hud.toast('쪽지를 내려놓았습니다', `${memo.author}의 메모가 다시 땅에서 반짝입니다`);
    return null;
  }

  private canPlaceAt(target: Tile, id: BlockId) {
    if (!this.world.canPlace(target, this.me.tile, id)) return false;
    const tiles = this.world.placeTiles(target, id);
    for (const { tile } of this.others.values()) {
      if (tiles.some(({ x, y }) => tile.x === x && tile.y === y)) return false;
    }
    return true;
  }

  private drawHover() {
    this.marker.clear();
    this.ghost.setVisible(false);
    // 축사와 과수원은 눌러서 돌보는 곳이고, 랜드마크의 방은 눌러서 걷고 살펴보는 곳이라 놓지 않는다.
    if (isBetweenMap(this.mapId) || this.ranch || this.orchard || isLandmarkRoom(this.mapId)) return;

    const stack = this.inventory.selectedStack;
    // 든 것은 화면 방향 그림이고, 놓는 것은 지금 화면 회전에서 그 쪽을 보는 월드 방향 id다(facing.ts placedBlock, 회전 0이면 그대로).
    const held = stack && isBlockItem(stack.id) ? placedBlock(stack.id) : undefined;
    // 매다는 것을 들었으면 가리킨 칸의 천장 자리를 보인다.
    if (held && isCeil(held)) {
      const tile = this.hoveredBlock ?? this.hoveredGround;
      if (!tile) return;
      const ok = this.placementSpot(held) !== null;
      const area = footprintOf(held, tile.x, tile.y);
      keepDepth(this.marker, DEPTH_OVERLAY);
      this.strokeTile(area.x0, area.y0, ok ? 0xffffff : 0xff6b5e, 0, area.a, area.b);
      this.dressBlock(this.ghost, held, tile.x, tile.y, CEIL_Z)
        .setAlpha(ok ? 0.7 : 0.35)
        .setTint(ok ? 0xffffff : 0xff6b5e)
        .setVisible(true);
      return;
    }
    // 매단 것을 가리키면(놓을 것이 없을 때) 그것을 회수할 것으로 보인다.
    if (this.hoveredCeil && !(held && this.placementSpot(held))) {
      const { x, y } = this.hoveredCeil;
      const id = this.world.blockAtLevel(x, y, CEIL_Z);
      const area = id ? footprintOf(id, x, y) : { x0: x, y0: y, a: 1, b: 1 };
      keepDepth(this.marker, areaDepth(area.x0, area.y0, area.a, area.b) + 2);
      this.strokeTile(area.x0, area.y0, this.reachesBlock({ x, y, z: CEIL_Z }) ? 0xffffff : 0xff6b5e, -(id ? dropOf(id) : 52), area.a, area.b);
      return;
    }
    if (this.hoveredWall) {
      const cell = this.hoveredWall;
      const spot = held && isWallDecor(held) ? this.wallSpot(cell, held) : null;
      const span = held ? (hangExtent(held)?.span ?? 1) : 1;
      const ok = held && isWallDecor(held) ? spot !== null : this.wallCollectTarget(cell) !== null;
      keepDepth(this.marker, DEPTH_OVERLAY);
      this.strokeWall(cell, ok ? 0xffffff : 0xff6b5e, span);
      if (held && isWallDecor(held)) {
        ensureWallDecorTexture(this);
        const low = backWallHang(this.mapId, held, cell);
        const ext = hangExtent(held);
        if (placeWallDecor(this.ghost, held, cell, low !== null && ext ? low - ext.low : 0)) {
          this.ghost.setAlpha(spot ? 0.7 : 0.35).setTint(spot ? 0xffffff : 0xff6b5e).setVisible(true);
          keepDepth(this.ghost, DEPTH_WALL_HANG + 0.001);
        }
      }
      return;
    }
    if (this.hoveredBlock) {
      const { x, y } = this.hoveredBlock;
      // 들고 있는 것을 놓을 수 있으면 그 자리를, 아니면 회수할 것을 테두리로 보인다.
      const spot = held ? this.placementSpot(held) : null;
      if (held && spot) {
        const lift = this.world.supportOf(x, y, spot.z, isFlat(held) || isRug(held)).lift;
        const area = footprintOf(held, x, y);
        keepDepth(this.marker, areaDepth(area.x0, area.y0, area.a, area.b) + 2);
        this.strokeTile(area.x0, area.y0, 0xffffff, -lift, area.a, area.b);
        this.dressBlock(this.ghost, held, x, y, spot.z).setAlpha(0.7).setTint(0xffffff).setVisible(true);
        return;
      }
      const target = this.collectTarget(this.hoveredBlock);
      const shown = target ?? { ...this.hoveredBlock, z: this.world.heightAt(x, y) - 1 };
      const id = this.world.blockAtLevel(shown.x, shown.y, shown.z);
      const area = id ? footprintOf(id, shown.x, shown.y) : { x0: x, y0: y, a: 1, b: 1 };
      const lift = id ? this.world.supportOf(shown.x, shown.y, shown.z + 1).lift : 0;
      const ok = target !== null && this.reachesBlock(target);
      keepDepth(this.marker, areaDepth(area.x0, area.y0, area.a, area.b) + 2);
      this.strokeTile(area.x0, area.y0, ok ? 0xffffff : 0xff6b5e, -lift, area.a, area.b);
      return;
    }

    // 시작마을 지울 수 있는 장식(2026-12-13): 든 블록을 그 바닥 칸에 놓을 수 없으면 장식 바닥을 블록 회수처럼 테두리로 보인다(손 닿으면 흰색, 아니면 붉은색).
    if (this.hoveredDecor && !(held !== undefined && this.hoveredGround && this.canPlaceAt(this.hoveredGround, held))) {
      const d = this.hoveredDecor;
      keepDepth(this.marker, areaDepth(d.x, d.y, d.w, d.d) + 2);
      this.strokeTile(d.x, d.y, this.reachableDecor() ? 0xffffff : 0xff6b5e, 0, d.w, d.d);
      return;
    }
    // 시작마을 깔린 바닥(2026-12-13 PM 덧붙임): 블록을 들지 않았으면 지울 수 있는 바닥 칸을 테두리로 보인다(손 닿으면 흰색, 아니면 붉은색).
    // 블록을 들었으면 놓기 그림이 먼저다(제가 정한 것, 지우기는 우클릭·길게 누르기로 그대로 됨).
    const floor = held === undefined ? this.floorTarget() : null;
    if (floor) {
      keepDepth(this.marker, DEPTH_OVERLAY);
      this.strokeTile(floor.x, floor.y, inBuildReach(this.me.tile, floor) ? 0xffffff : 0xff6b5e, 0);
      return;
    }
    if (!this.hoveredGround) return;
    const id = held;
    if (stack && !id) return;
    const { x, y } = this.hoveredGround;
    const ok = id !== undefined && this.canPlaceAt(this.hoveredGround, id);
    // 큰 가구는 차지할 칸 전체를 그린다.
    const area = id !== undefined ? footprintOf(id, x, y) : { x0: x, y0: y, a: 1, b: 1 };
    keepDepth(this.marker, this.markDepth(area.x0, area.y0, area.a, area.b));
    this.strokeTile(area.x0, area.y0, ok ? 0xffffff : 0xff6b5e, 0, area.a, area.b);

    if (id !== undefined && !isWallDecor(id)) {
      this.dressBlock(this.ghost, id, x, y)
        .setAlpha(ok ? 0.7 : 0.35)
        .setTint(ok ? 0xffffff : 0xff6b5e)
        .setVisible(true);
    }
  }

  /** 벽 칸(벽을 따라 span칸)의 벽면 테두리를 긋는다. */
  private strokeWall(cell: WallCell, color: number, span = 1) {
    const pts = wallOutline(cell, span);
    this.marker.lineStyle(1, color, 0.95).beginPath();
    this.marker.moveTo(pts[0].x, pts[0].y);
    for (const p of pts.slice(1)) this.marker.lineTo(p.x, p.y);
    this.marker.closePath().strokePath();
  }

  /** 칸 (x, y)부터 x 방향 a칸, y 방향 b칸의 바닥 꼭짓점 넷(월드 x, y 변을 따라 도는 차례). 언덕 맵은 첫 칸의 땅 높이에 맞춘다. */
  private tilePoints(x: number, y: number, a = 1, b = 1) {
    const pts = [gridToWorld(x, y), gridToWorld(x + a, y), gridToWorld(x + a, y + b), gridToWorld(x, y + b)];
    const { hill } = this.world.map;
    if (hill) pts.forEach((p, i) => (p.y -= hill.cornerLift(x, y, i === 1 || i === 2 ? 1 : 0, i > 1 ? 1 : 0)));
    return pts;
  }

  /** 바닥 칸 표시(놓기 테두리, 걸어갈 곳)의 깊이: 보통 바닥 바로 위, 언덕의 절벽 그림이 선 칸이면 그 그림 바로 위 */
  private markDepth(x: number, y: number, a = 1, b = 1) {
    if (!this.world.map.hill) return DEPTH_OVERLAY;
    for (let j = y; j < y + b; j++) for (let i = x; i < x + a; i++) if (this.hills.isCover(i, j)) return areaDepth(x, y, a, b) + COVER_MARK_DEPTH;
    return DEPTH_OVERLAY;
  }

  /** 칸 (x, y)부터 x 방향 a칸, y 방향 b칸의 테두리를 긋는다. lift는 땅에서 잰 높이(위로 −)이고, 0이면 땅 높이에 맞춘다. */
  private strokeTile(x: number, y: number, color: number, lift: number, a = 1, b = 1) {
    const pts = lift ? [gridToWorld(x, y), gridToWorld(x + a, y), gridToWorld(x + a, y + b), gridToWorld(x, y + b)] : this.tilePoints(x, y, a, b);
    this.marker.lineStyle(1, color, 0.95).beginPath();
    this.marker.moveTo(pts[0].x, pts[0].y + lift);
    for (const p of pts.slice(1)) this.marker.lineTo(p.x, p.y + lift);
    this.marker.closePath().strokePath();
  }

  /**
   * 블록을 놓을 수 있는 범위: 둘레 8칸의 마름모와, 그 네 변의 가운데 바깥에 붙은 한 칸씩.
   * 칸마다 옅게 칠하고, 테두리는 범위 밖 칸과 맞닿은 변에만 긋는다. 그래야 마름모와 더 닿는 칸 사이에 금이 생기지 않는다.
   */
  private drawRange() {
    this.range.clear();
    for (const rows of this.rangeRows) rows.clear().setVisible(false);
    if (isBetweenMap(this.mapId) || this.mapId === 'orchard' || isLandmarkRoom(this.mapId)) return;
    const size = this.world.map.size;
    const me = this.me.tile;
    const far = BUILD_RANGE;
    const reach = new Set<string>();
    for (let dy = -far; dy <= far; dy++) {
      for (let dx = -far; dx <= far; dx++) {
        const tile = { x: me.x + dx, y: me.y + dy };
        if (tile.x < 0 || tile.y < 0 || tile.x >= size || tile.y >= size) continue;
        if (inBuildReach(me, tile)) reach.add(`${tile.x},${tile.y}`);
      }
    }
    const inside = (x: number, y: number) => reach.has(`${x},${y}`);

    this.range.fillStyle(0xffffff, 0.05).lineStyle(1, 0xffffff, 0.5);
    let used = 0;
    const rowOf = new Map<number, Phaser.GameObjects.Graphics>();
    for (const key of reach) {
      const [x, y] = key.split(',').map(Number);
      const corners = this.tilePoints(x, y);
      // 언덕의 절벽 그림이 선 칸은 그 그림 위에 그려야 보인다: 보기 줄마다 작은 그래픽 하나를 그 깊이에 둔다.
      let range = this.range;
      if (this.hills.isCover(x, y)) {
        const order = viewOrder(x, y);
        let row = rowOf.get(order);
        if (!row) {
          row = this.rangeRows[used] ?? this.add.graphics();
          this.rangeRows[used++] = row;
          rowOf.set(order, row);
          keepDepth(row, depthOf(x, y) + COVER_MARK_DEPTH).setVisible(this.range.visible).fillStyle(0xffffff, 0.05).lineStyle(1, 0xffffff, 0.5);
        }
        range = row;
      }
      range.beginPath();
      range.moveTo(corners[0].x, corners[0].y);
      for (const p of corners.slice(1)) range.lineTo(p.x, p.y);
      range.closePath().fillPath();
      // 변마다 바깥 이웃: 위쪽 변은 (x, y-1), 오른쪽은 (x+1, y), 아래쪽은 (x, y+1), 왼쪽은 (x-1, y)
      const neighbors = [
        [x, y - 1],
        [x + 1, y],
        [x, y + 1],
        [x - 1, y],
      ];
      neighbors.forEach(([nx, ny], i) => {
        if (inside(nx, ny)) return;
        const a = corners[i];
        const b = corners[(i + 1) % 4];
        range.lineBetween(a.x, a.y, b.x, b.y);
      });
    }
  }


  /**
   * 지금 가리키는 곳에 놓을 자리. 벽지·벽걸이는 가리킨 벽 칸, 블록을 가리키면 그 위(납작한 것만 깔린 칸은 바닥처럼, 큰 가구가 덮은
   * 칸은 그 가구 윗면), 빈 바닥을 가리키면 바닥이다. z는 그 칸에 쌓인 수다.
   */
  private placementSpot(id: BlockId): (Tile & { z: number }) | null {
    if (isLandmarkRoom(this.mapId)) return null;
    // 매다는 것: 가리킨 칸의 천장 자리. 지붕이 있는 맵(벽지를 붙이는 맵과 같음)에서만 건다(room-rules.md 7절).
    if (isCeil(id)) {
      const tile = this.hoveredBlock ?? this.hoveredGround;
      if (!tile || !CEIL_MAPS.has(this.mapId)) return null;
      return this.world.canHang(tile, this.me.tile, id) ? { ...tile, z: CEIL_Z } : null;
    }
    if (isWallDecor(id)) {
      if (this.hoveredWall) return this.wallSpot(this.hoveredWall, id);
      // 벽지는 놓는 벽 위에도 바른다(그 칸 맨 위가 놓는 벽일 때, 2026-11-25).
      const target = this.hoveredBlock;
      if (!target || this.world.ownerOf(target.x, target.y)) return null;
      // 벽걸이는 놓는 벽에 건다(높은 벽 2026-11-27, 낮은 벽 같은 날 사용자 "우리가 세운 벽에도 장식품을").
      if (!isPaper(id)) return this.wallHangSpot(target, id);
      // 벽걸이가 걸린 높은 벽에는 벽지를 더 바르지 않는다(벽지는 벽 바로 위 자리).
      const top = this.world.topAt(target.x, target.y);
      if (top && blockArt(top.id).kind === 'hang') return null;
      return this.world.canStack(target, this.me.tile, id) ? { ...target, z: this.world.heightAt(target.x, target.y) } : null;
    }
    if (this.hoveredBlock) {
      const target = this.hoveredBlock;
      const { x, y } = target;
      const z = this.world.heightAt(x, y);
      if (this.world.ownerOf(x, y)) return this.world.canPlaceOnCover(target, this.me.tile, id) ? { x, y, z } : null;
      if (this.world.isFlatStack(x, y)) return this.canPlaceAt(target, id) ? { x, y, z } : null;
      return this.world.canStack(target, this.me.tile, id) ? { x, y, z } : null;
    }
    return this.hoveredGround && this.canPlaceAt(this.hoveredGround, id) ? { ...this.hoveredGround, z: 0 } : null;
  }

  /**
   * 벽 칸에 벽지·벽걸이를 붙일 자리. 손은 벽 칸 바로 앞 바닥에 닿아야 하고, 벽 그림에 그린 문 자리에는 붙이지 않는다(포탈 뒤 벽 칸은 붙임, 2026-11-27).
   * 벽지는 칸마다 하나, 벽걸이는 한 칸에 벽지까지 5개다.
   */
  private wallSpot(cell: WallCell, id: BlockId): (Tile & { z: number }) | null {
    if (!inBuildReach(this.me.tile, wallFront(cell))) return null;
    const z = this.world.heightAt(cell.x, cell.y);
    if (z >= MAX_STACK) return null;
    const usable = (c: WallCell) => wallCellAt(this.mapId, c.x, c.y)?.side === cell.side && !this.blockedWalls.has(`${c.x},${c.y}`);
    if (!usable(cell)) return null;
    const stackOf = (c: Tile) => Array.from({ length: this.world.heightAt(c.x, c.y) }, (_, i) => this.world.blockAtLevel(c.x, c.y, i));
    const mine = hangExtent(id);
    if (!mine) return WALL_PAPER_OFF.has(this.mapId) || stackOf(cell).some((b) => b && blockArt(b).kind === 'paper') ? null : { x: cell.x, y: cell.y, z };
    for (let k = 1; k < mine.span; k++) if (!usable(wallNext(cell, k))) return null;
    // 문 칸(빈방 발코니 문)에 걸치면 문 위로 올려 건다. 올려도 벽에 들어가지 않으면 걸지 않는다.
    if (backWallHang(this.mapId, id, cell) === null) return null;
    // 벽걸이는 겹쳐 건다(2026-11-27 사용자, room-rules.md 13절): 한 칸에 벽지까지 5개, 높이·칸 겹침은 보지 않는다.
    // 같은 벽걸이를 같은 칸에 또 거는 것만 막는다(똑같이 포개져 하나로 보임).
    if (stackOf(cell).includes(id)) return null;
    return { x: cell.x, y: cell.y, z };
  }

  /**
   * 놓는 벽에 벽걸이를 걸 자리(room-rules.md 13.2, 낮은 벽은 2026-11-27 사용자 "우리가 세운 벽에도 장식품을"): 그 칸 쌓기(z 0~4) 안에서
   * 벽·벽지·벽걸이 위 다음 z다. 그림이 그 벽 높이에 들어가야 하고(roomArt.hangOnWall), 두 칸 이상 벽걸이는 뻗는 옆 칸도 같은 방향·같은 높이의
   * 놓는 벽이어야 한다. 같은 벽걸이를 또 걸지 않는다.
   */
  private wallHangSpot(target: Tile, id: BlockId): (Tile & { z: number }) | null {
    const wall = this.hangWallAt(target.x, target.y);
    const mine = hangExtent(id);
    if (!wall || !mine || hangOnWall(id, wall.height) === null || !inBuildReach(this.me.tile, target)) return null;
    const z = this.world.heightAt(target.x, target.y);
    if (z >= MAX_STACK) return null;
    for (let k = wall.z + 1; k < z; k++) {
      const above = this.world.blockAtLevel(target.x, target.y, k);
      if (!above || !isWallDecor(above) || above === id) return null;
    }
    for (let k = 1; k < mine.span; k++) {
      const next = wall.axis === 'x' ? this.hangWallAt(target.x + k, target.y) : this.hangWallAt(target.x, target.y + k);
      if (!next || next.axis !== wall.axis || next.height !== wall.height) return null;
    }
    return { x: target.x, y: target.y, z };
  }

  /**
   * 칸에 놓인, 벽걸이를 거는 놓는 벽: 높이 z, 방향, 벽 높이(px). 벽지를 바르는 벽과 같다(유리 칸막이와 난간은 빼고, blocks.ts canStackOn).
   * 낮은 벽 위 윗면이 있는 벽(낮은 벽 18, 낮은 나무 난간)은 그 윗면 높이다.
   */
  private hangWallAt(x: number, y: number): { z: number; axis: 'x' | 'y'; height: number } | null {
    const wall = this.placedWallAt(x, y);
    const art = wall ? blockArt(wall.id) : null;
    if (!wall || art?.kind !== 'pwall' || art.axis === 'none' || art.style === 'rd_wall_glass') return null;
    return { z: wall.z, axis: art.axis, height: topOf(wall.id) ?? wallStyleHeight(art.style) };
  }

  /** 벽 칸에서 회수할 것(맨 위). 없거나 손이 닿지 않으면 null */
  private wallCollectTarget(cell: WallCell) {
    const top = this.world.topAt(cell.x, cell.y);
    if (!top || !inBuildReach(this.me.tile, wallFront(cell))) return null;
    return { x: cell.x, y: cell.y, z: top.z };
  }

  /**
   * 가리킨 칸에서 회수할 것: 그 칸의 맨 위. 큰 가구가 덮은 칸은 위에 올린 소품, 없으면 그 가구다.
   * 위에 무엇이 있으면 아래 것은 회수하지 않는다(2026-11-24): 같은 칸은 맨 위만, 큰 가구는 덮은 칸에 올린 것이 없을 때만. 그러면 null
   */
  private collectTarget(cell: Tile): (Tile & { z: number }) | null {
    const top = this.world.topAt(cell.x, cell.y);
    const owner = this.world.ownerOf(cell.x, cell.y);
    const target = top && (!owner || !isFlat(top.id)) ? { x: cell.x, y: cell.y, z: top.z } : (owner ?? null);
    if (!target) return null;
    if (target.z !== this.world.heightAt(target.x, target.y) - 1) return null;
    for (const t of this.world.coveredBy(target.x, target.y, target.z)) if (!this.world.isFlatStack(t.x, t.y)) return null;
    return target;
  }

  private placeBlock() {
    const stack = this.inventory.selectedStack;
    if (!stack || !isBlockItem(stack.id)) return;
    const id = placedBlock(stack.id);
    const spot = this.placementSpot(id);
    if (!spot) {
      const ground = this.hoveredGround;
      if (this.farm && ground && !this.hoveredBlock && isGate(ground.x, ground.y) && inBuildReach(this.me.tile, ground)) {
        this.notice('입구 칸입니다', '입구 칸에는 블록을 놓을 수 없습니다.');
      }
      return;
    }
    const { x, y, z } = spot;

    // 블록은 무제한이라 가방에서 빼지 않는다. 먼저 화면에 놓고, 다른 사람이 먼저 놓아 실패하면 되돌린다.
    const { mapId } = this;
    this.hud.onBarUse?.();
    this.spawnBlock(spot, z, id);
    sound.play('block_place');
    void this.session.placeBlock(x, y, z, id).then((placed) => {
      if (placed || mapId !== this.mapId) return;
      this.removeBlockAt(x, y, z);
      void this.session.syncBlocks();
    });
  }

  /** 칸 (x, y)의 높이 z 블록에 손이 닿는지. 큰 가구는 차지한 칸 중 하나에만 닿으면 된다. */
  private reachesBlock(target: Tile & { z: number }) {
    const id = this.world.blockAtLevel(target.x, target.y, target.z);
    const { x0, y0, a, b } = id ? footprintOf(id, target.x, target.y) : { x0: target.x, y0: target.y, a: 1, b: 1 };
    for (let y = y0; y < y0 + b; y++) {
      for (let x = x0; x < x0 + a; x++) if (inBuildReach(this.me.tile, { x, y })) return true;
    }
    return false;
  }

  /** 지금 가리키는 것 중 회수할 것(벽 칸이나 블록 칸). 없거나 손이 닿지 않으면 null */
  private hoveredCollect(): (Tile & { z: number }) | null {
    // 매단 것 그림을 가리키면 천장 자리를 치운다(room-rules.md 7절).
    if (this.hoveredCeil) {
      const target = { ...this.hoveredCeil, z: CEIL_Z };
      return this.reachesBlock(target) ? target : null;
    }
    if (this.hoveredWall) return this.wallCollectTarget(this.hoveredWall);
    const target = this.hoveredBlock ? this.collectTarget(this.hoveredBlock) : null;
    return target && this.reachesBlock(target) ? target : null;
  }

  private async collectBlock() {
    const target = this.hoveredCollect();
    if (!target) {
      // 블록이 아니면 가리킨 시작마을 장식을, 장식도 아니면 깔린 바닥 한 칸을 지운다(2026-12-13).
      if (this.hoveredDecor) await this.removeHoveredDecor();
      else await this.removeHoveredFloor();
      return;
    }
    if (this.farm && this.farm.at(target.x, target.y)?.owner !== this.session.profile.id) {
      this.notice('남의 땅입니다', '농장 블록은 땅 주인만 회수합니다.');
      return;
    }
    const { x, y, z } = target;

    // 블록은 무제한이라 회수해도 가방은 그대로다. 놓인 것만 치운다.
    const { mapId } = this;
    this.hud.onBarUse?.();
    const removed = await this.session.removeBlock(x, y, z);
    if (!removed) return;
    if (mapId !== this.mapId) return;
    this.removeBlockAt(x, y, z);
    sound.play('block_remove');
  }

  /** 바닥 타일을 넣을 층. 언덕의 절벽 그림 위에 깐 타일은 그 그림보다 앞이어야 해서 장면 목록에 둔다(undefined). */
  private floorListOf(id: BlockId, x: number, y: number) {
    return isFloorTile(id) && !this.hills.isCover(x, y) ? this.floorTiles : undefined;
  }

  /** 언덕 맵: 절벽 그림이 선 칸에 걸친 여러 칸 깔개 조각을 맞춘다(hillLayer.ts layRug). */
  private syncRug(id: BlockId, x: number, y: number, z: number, image: Phaser.GameObjects.Image) {
    if (!this.world.map.hill || !this.isFlatLaid(id)) return;
    const { x0, y0, a, b } = footprintOf(id, x, y);
    if (a * b < 2) return;
    const cells = Array.from({ length: a * b }, (_, i) => ({ x: x0 + (i % a), y: y0 + Math.floor(i / a) }));
    this.hills.layRug(`${x},${y},${z}`, image, image.depth < 100 ? cells : [], z);
  }

  private spawnBlock({ x, y }: Tile, z: number, id: BlockId) {
    this.world.place(x, y, z, id);
    if (z === 0 && isFloorTile(id)) this.floorTileChanged(x, y);
    const image = this.dressBlock(this.add.image(0, 0, 'tiles'), id, x, y, z);
    this.blockImages.set(`${x},${y},${z}`, image);
    // 바닥 타일은 따로 묶은 층에 넣는다(걸을 때 장면 정렬에서 빠짐).
    const list = this.floorListOf(id, x, y);
    if (list) list.add(image);
    this.blockChunks.add(image, x, y, list);
    this.syncRug(id, x, y, z, image);
    this.glows.addBlock(id, x, y, z, image.depth, z === CEIL_Z ? 0 : this.world.supportOf(x, y, z).lift, this.world.groundLift(x, y));
    // 끈 그림이 따로 없는 꺼진 등은 켠 그림을 어둡게 칠한다(임시).
    if (isOff(id) && isDim(id)) image.setTint(OFF_TINT);
    else if (!LIGHT_BLOCKS[id] && image.depth >= 100) this.shadeStanding(image, id, x, y);
    this.redressAround(x, y, z, id);
    this.xmasDecor.syncBlocks((bx, by) => this.world.isOccupied(bx, by));
    if (this.borders.size) {
      this.syncBorder(x, y);
      for (const cell of this.world.coveredBy(x, y, z)) this.syncBorder(cell.x, cell.y);
    }
    const art = blockArt(id);
    if (art.kind === 'door') {
      this.doors.set(`${x},${y}`, { x, y, z, open: false, half: false, closeAt: 0 });
      this.doorsDirty = true;
    }
    if (art.kind === 'window') this.windows.add(`${x},${y},${z}`);
    const rule = this.blockKeepRule(id, x, y);
    if (rule === 'skip') return;
    // 포탈이나 안내판을 덮으면 늘 반투명하게 그린다(2026-11-16 사용자 "가려지면 안 된다").
    if (this.keepClear.covers(image)) {
      image.setAlpha(KEEP_CLEAR_ALPHA);
      this.keptBlocks.add(image);
      return;
    }
    if (rule === 'cover') this.covers.add([image]);
  }

  /**
   * 놓인 블록이 포탈 지키기(keepClear)와 가림 검사(CoverFader) 대상인지: 'skip'은 둘 다 아님, 'guard'는 포탈 지키기만, 'cover'는 둘 다.
   * 놓을 때(spawnBlock)와 화면을 돌린 뒤(keepViewClear) 같은 규칙을 쓴다.
   */
  private blockKeepRule(id: BlockId, x: number, y: number): 'skip' | 'guard' | 'cover' {
    const art = blockArt(id);
    // 단·계단이 놓이면 그 칸에 선 사람 높이가 바뀐다(다음 프레임에 캐릭터가 읽음). 커튼은 가림 검사에서 뺀다(창문이 맡음).
    if (art.kind === 'curtain') return 'skip';
    // 벽지·벽걸이(늘 바닥 것보다 뒤), 바닥 타일, 깔개, 손바닥만 한 소품은 캐릭터를 가리지 않으므로 가림 검사와 포탈 지키기에서 뺀다.
    if (art.kind === 'hang' || art.kind === 'ftile' || isRug(id) || (art.kind === 'paper' && wallCellAt(this.mapId, x, y))) return 'skip';
    if (art.kind === 'room' && art.slot === 'top' && art.frame[3] < 24) return 'skip';
    // 나무, 가구, 놓는 벽, 높이 쌓은 상자는 뒤에 선 캐릭터를 가리므로 반투명하게 할 대상에 넣는다.
    if (art.kind === 'outdoor' && !BLOCKS[id].solid) return 'guard';
    return art.kind !== 'tile' ? 'cover' : 'guard';
  }

  /**
   * 블록을 놓거나 치운 뒤 높이·모양이 바뀌는 이웃 그림을 다시 입힌다(놓을 때 한 번, 최대 열 장 안팎).
   * 같은 칸의 위층(받침 높이), 큰 가구가 덮은 칸의 소품(가구 윗면 높이 ↔ 바닥), 놓는 벽 옆 네 칸의 놓는 벽(이음 모양).
   */
  private redressAround(x: number, y: number, z: number, id: BlockId) {
    const redress = (cx: number, cy: number, cz: number) => {
      const image = this.blockImages.get(`${cx},${cy},${cz}`);
      const placed = this.world.blockAtLevel(cx, cy, cz);
      if (image && placed) this.dressBlock(image, placed, cx, cy, cz);
    };
    const height = this.world.heightAt(x, y);
    for (let k = z + 1; k < height; k++) redress(x, y, k);
    for (const t of this.world.coveredBy(x, y, z)) {
      for (let k = 0; k < this.world.heightAt(t.x, t.y); k++) redress(t.x, t.y, k);
    }
    if (isWallLike(id)) {
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const n = this.placedWallAt(x + dx, y + dy);
        if (!n) continue;
        redress(x + dx, y + dy, n.z);
        // 그 벽에 바른 벽지(창문이면 커튼)도 같은 모양으로 다시 그린다.
        const above = this.world.blockAtLevel(x + dx, y + dy, n.z + 1);
        if (above && (isPaper(above) || blockArt(above).kind === 'curtain')) redress(x + dx, y + dy, n.z + 1);
      }
    }
  }

  /** 칸 (x, y)에 선 캐릭터를 올려 그리는 높이(단·계단). 캐릭터가 걸음마다 읽는다. */
  private readonly floorLiftAt = (x: number, y: number) => this.world.floorLift(x, y);
  private readonly isLedgeAt = (a: Tile, b: Tile) => this.world.isLedge(a, b);
  private readonly walkLiftAt = (ax: number, ay: number, bx: number, by: number, t: number) => this.world.walkLift(ax, ay, bx, by, t);

  /** 칸에 놓인 놓는 벽·문·창문의 높이(아트 px): 놓는 벽은 그 재질, 문·창문은 이어진 옆 벽을 따른다. */
  private wallHeightAt(x: number, y: number) {
    const wall = this.placedWallAt(x, y);
    const art = wall ? blockArt(wall.id) : null;
    if (!art) return 0;
    if (art.kind === 'pwall') return topOf(wall!.id) ?? wallStyleHeight(art.style);
    return art.kind === 'door' || art.kind === 'window' ? this.openingWall(x, y, art.axis).height : 0;
  }

  /**
   * 문·창문 칸이 쓸 벽 재질과 높이: 같은 줄 앞뒤 칸 가운데 먼저 있는 놓는 벽의 것(그 재질의 구멍 벽 그림이 있을 때), 없으면 높은 흰 벽이다
   * (디자인 room-decor-3.md '문 — 그림 구조').
   */
  private openingWall(x: number, y: number, axis: 'x' | 'y'): { style: string; height: number } {
    for (const [dx, dy] of axis === 'x' ? [[1, 0], [-1, 0]] : [[0, 1], [0, -1]]) {
      const n = this.placedWallAt(x + dx, y + dy);
      const art = n ? blockArt(n.id) : null;
      if (art?.kind === 'pwall' && art.axis !== 'none' && layerFrame(`slot:${art.style}:${axis}`)) {
        return { style: art.style, height: wallStyleHeight(art.style) };
      }
    }
    return { style: 'rd_wallh_white', height: 76 };
  }

  /**
   * 문·끼우는 창문: 블록 그림은 구멍 벽이고, 문짝(닫힘·열림)이나 창문(낮·밤)을 같은 기준점에 한 겹 더 그린다(blockExtras).
   * 미리보기(ghost)는 구멍 벽만 보인다.
   */
  private dressOpening(image: Phaser.GameObjects.Image, id: BlockId, x: number, y: number, z: number, lift: number, depth: number) {
    const art = blockArt(id);
    if (art.kind !== 'door' && art.kind !== 'window') return image;
    ensureRoomTextures(this);
    const { style, height } = this.openingWall(x, y, art.axis);
    const c = tileCenter(x, y);
    const put = (target: Phaser.GameObjects.Image, name: string, at: number) => {
      const f = layerFrame(name);
      if (!f) return target.setVisible(false);
      target.setVisible(true).setTexture(layerSheet(name), name).setOrigin(f[4] / f[2], f[5] / f[3]).setPosition(c.x, c.y - lift);
      return keepDepth(target, at);
    };
    // 화면 회전 90·270도에서는 x·y 축 그림이 바뀐다(재질·높이는 월드 축으로 찾음).
    const axis = viewAxis(art.axis);
    put(image, `${art.kind === 'door' ? 'slot' : 'winslot'}:${style}:${axis}`, depth);
    if (image === this.ghost) return image;
    const key = `${x},${y},${z}`;
    let extra = this.blockExtras.get(key);
    if (!extra) {
      extra = this.add.image(0, 0, 'room/room-openings');
      this.blockExtras.set(key, extra);
      this.blockChunks.add(extra, x, y);
    }
    const door = this.doors.get(`${x},${y}`);
    const name =
      art.kind === 'door'
        ? `door:${art.door}:${height}:${axis}:${door?.half ? 'half' : door?.open ? 'open' : 'shut'}`
        : `window:${art.win}:${height}:${axis}:${this.dayPhase}`;
    put(extra, name, depth + SUPPORT_DEPTH / 4);
    extra.setAlpha(image.alpha);
    return image;
  }

  /** 커튼·블라인드: 바로 아래 z의 창문과 같은 기준점에 그 창 바로 앞 깊이로 그린다. 아래가 창문이 아니면 숨긴다. */
  private dressCurtain(image: Phaser.GameObjects.Image, id: BlockId, x: number, y: number, z: number) {
    const art = blockArt(id);
    const below = z > 0 ? this.world.blockAtLevel(x, y, z - 1) : undefined;
    if (art.kind !== 'curtain' || !below || !isWindow(below)) return image.setVisible(false);
    ensureRoomTextures(this);
    const { height } = this.openingWall(x, y, art.axis);
    const name = `curtain:${art.cur}:${height}:${viewAxis(art.axis)}:${art.open ? 'open' : 'shut'}`;
    const f = layerFrame(name);
    if (!f) return image.setVisible(false);
    const { lift, on } = this.world.supportOf(x, y, z - 1);
    const c = tileCenter(x, y);
    image.setVisible(true).setTexture('room/room-openings', name).setOrigin(f[4] / f[2], f[5] / f[3]).setPosition(c.x, c.y - lift);
    return keepDepth(image, this.depthFor(below, x, y, z - 1, lift, on) + SUPPORT_DEPTH / 2);
  }

  /**
   * 놓는 벽에 건 벽걸이(room-rules.md 13.2): 뒤쪽 벽과 같은 기울기 그림을 그 벽의 보이는 면에 놓는다. 낮은 벽은 그 벽 높이에 맞춰 내려 건다(hangOnWall).
   * x 방향 벽은 앞-왼쪽 면(오른쪽 벽 기울기), y 방향 벽은 앞-오른쪽 면(왼쪽 벽 기울기)이다. 깊이는 뻗은 마지막 칸의 벽 바로 앞이고,
   * 같은 칸은 나중에 건 것(z 큰 것)이 앞이다. 아래에 거는 벽이 없거나 그림이 들어가지 않으면(옛 자료) 숨긴다.
   */
  private dressWallHang(image: Phaser.GameObjects.Image, id: BlockId, x: number, y: number, z: number) {
    const wall = this.hangWallAt(x, y);
    const ext = hangExtent(id);
    const hang = wall ? hangOnWall(id, wall.height) : null;
    if (!wall || !ext || hang === null || wall.z >= z) return image.setVisible(false);
    ensureWallDecorTexture(this);
    const lift = this.world.supportOf(x, y, wall.z).lift + hang - ext.low;
    // 화면 회전: 늘 지금 보이는 면에 건다(제가 정한 것). 그림 기준 칸은 뻗은 칸 중 화면에서 벽을 따라 가장 뒤 칸이다. 회전 0이면 (x, y)다.
    const end = wall.axis === 'x' ? { x: x + ext.span - 1, y } : { x, y: y + ext.span - 1 };
    const axis = viewAxis(wall.axis);
    const p = viewCell(x, y);
    const q = viewCell(end.x, end.y);
    const at = axis === 'x' ? (q.x < p.x ? q : p) : q.y < p.y ? q : p;
    const base = axis === 'x' ? projectView(at.x, at.y + WALL_FACE) : projectView(at.x + WALL_FACE, at.y);
    if (!placeWallDecorAt(image, id, axis === 'x' ? 'right' : 'left', { x: base.x, y: base.y - lift })) return image.setVisible(false);
    image.setVisible(true);
    const last = Math.max(depthOf(x, y), depthOf(end.x, end.y));
    return keepDepth(image, last + wall.z * STACK_DEPTH + SUPPORT_DEPTH * 0.6 + z * 0.00001);
  }

  /** 화면 점 (wx, wy)가 가리키는 천장에 매단 것의 놓은 칸. 줄 위 끝(76px)부터 가장 낮은 곳까지를 본다. */
  private ceilAtPoint(wx: number, wy: number): Tile | null {
    if (!CEIL_MAPS.has(this.mapId)) return null;
    for (const h of [44, 52, 60, 68, 76]) {
      const g = worldToGrid(wx, wy + h);
      const hit = this.world.ceilAt(Math.floor(g.gx), Math.floor(g.gy));
      if (!hit) continue;
      const { x0, y0, a, b } = footprintOf(hit.id, hit.x, hit.y);
      const c = gridToWorld(x0 + a / 2, y0 + b / 2);
      const up = c.y - wy;
      if (Math.abs(wx - c.x) <= 8 * (a + b) && up >= dropOf(hit.id) - 2 && up <= 78) return { x: hit.x, y: hit.y };
    }
    return null;
  }

  /** 밖이 보이는 방(cityRooms.ts VIEW_ROOMS)의 창밖 풍경을 지금 시간대(밤·새벽은 밤 풍경)에 맞춘다. 바뀌었으면 구워 둔 방 그림을 버리고 true */
  private syncRoomViews() {
    if (!setRoomNight(this.dayPhase === 'evening' || this.dayPhase === 'dawn')) return false;
    for (const room of VIEW_ROOMS) for (let r = 0; r < 4; r++) if (this.textures.exists(interiorKey(room, r))) this.textures.remove(interiorKey(room, r));
    for (const room of SHOP_VIEW_ROOMS) for (let r = 0; r < 4; r++) if (this.textures.exists(interiorKey(room, r))) this.textures.remove(interiorKey(room, r));
    for (const room of DRESS_VIEW_ROOMS) for (let r = 0; r < 4; r++) if (this.textures.exists(interiorKey(room as MapId, r))) this.textures.remove(interiorKey(room as MapId, r));
    return true;
  }

  /** 밤 그늘이 진 뒤에도 얼굴과 옷이 배경과 구별되게 한다. */
  private lightPeople() {
    const on = this.daylight.moonlit;
    this.me?.setMoonlight(on);
    for (const person of this.others.values()) person.setMoonlight(on);
    for (const mate of this.mates.all.values()) mate.avatar.setMoonlight(on);
    this.residents.setMoonlight(on);
    for (const { image } of this.npcs.all) {
      if (on) brightenBody(image);
      else image.setTintMode(Phaser.TintModes.MULTIPLY).clearTint();
    }
  }

  /** 창문과 도시 풍경, 마을의 풀과 눈을 새 시간대에 맞춘다. */
  private setDayPhase(phase: DayPhase) {
    if (phase === this.dayPhase) return;
    this.dayPhase = phase;
    this.lightPeople();
    if (this.mapId === DEFAULT_MAP && this.world && this.ground.texture.key !== this.fieldTextureKey(viewTurn())) {
      this.applyField(viewTurn());
    }
    this.phaseArt.setPhase(phase);
    // 통유리 방 안에 있으면 창밖 풍경을 새 시간대 것으로 다시 굽는다.
    if (this.syncRoomViews() && ((VIEW_ROOMS as readonly string[]).includes(this.mapId) || (SHOP_VIEW_ROOMS as readonly string[]).includes(this.mapId) || DRESS_VIEW_ROOMS.includes(this.mapId))) this.applyTurn(viewTurn());
    this.workBackdrop.setPhase(phase);
    this.tintGlints();
    this.fair?.phase();
    this.store?.dusk();
    this.school?.dusk();
    this.tintFloor();
    for (const key of this.windows) {
      const [x, y, z] = key.split(',').map(Number);
      const id = this.world.blockAtLevel(x, y, z);
      const image = this.blockImages.get(key);
      if (id && image) this.dressBlock(image, id, x, y, z);
    }
  }

  /**
   * 문을 연다·닫는다(room-rules.md 3절, 서버 상태 없음): 문 칸을 가운데로 한 3 × 3 안에 보이는 캐릭터(나와 남)가 있으면 열고,
   * 모두 나가고 0.5초 뒤 닫는다. 누가 칸을 옮겼을 때(doorsDirty)와 닫기로 한 때에만 본다(매 프레임 보지 않음).
   */
  private updateDoors(time: number) {
    if (!this.doors.size) return;
    const { x: mx, y: my } = this.me.tile;
    if (mx !== this.doorTile.x || my !== this.doorTile.y) {
      this.doorTile = { x: mx, y: my };
      this.doorsDirty = true;
    }
    if (!this.doorsDirty && time < this.nextDoorAt) return;
    this.doorsDirty = false;
    this.nextDoorAt = Infinity;
    const near = (d: Tile) => {
      if (inReach(this.me.tile, d)) return true;
      for (const avatar of this.others.values()) if (!avatar.isHidden && inReach(avatar.tile, d)) return true;
      return false;
    };
    for (const door of this.doors.values()) {
      if (near(door)) {
        door.closeAt = 0;
        if (!door.open) this.setDoor(door, true);
      } else if (door.open) {
        if (!door.closeAt) door.closeAt = time + DOOR_CLOSE_MS;
        if (time >= door.closeAt) {
          door.closeAt = 0;
          this.setDoor(door, false);
        } else this.nextDoorAt = Math.min(this.nextDoorAt, door.closeAt);
      }
    }
  }

  /**
   * 걸어서 지나가는 문(빈방·발코니의 발코니 문, 4층 발코니 문, 빌라 현관문, 마을 건물 문, 건물 안 나가는 문)을 여닫는다: 넘어가는 중이거나, 막 넘어와 잠시 열어 두는 동안이거나,
   * 문 앞 칸에서 문 쪽(벽 문은 dy < 0, 그 밖에는 문마다 넘어가는 쪽, walkDoor.ts intoDoor)을 보는 사람(나와 보이는 남)이 있으면 열고, 아니면 닫는다. 프레임 넘기기는 WalkDoor가 70ms마다 한다.
   * 이 맵에 문이 없으면 바로 끝나고, 있어도 문마다 칸·방향 비교 몇 번이다(빌라 복도 문 열 개, 시작마을 여덟 개).
   * 빌라 빈 방 문은 '내 방으로 하기'를 물어야 하는 동안(내 방이 없음) 내가 보고 서 있어도 열지 않는다(확인 창이 먼저).
   */
  private updateWalkDoor(time: number) {
    for (const door of this.walkDoors) {
      const facing = (a: Avatar) => {
        if (a.isHidden) return false;
        const front = door.portalInFront(a.tile);
        return front !== undefined && intoDoor(front, a.gridFacing);
      };
      const mine = this.doorPass ? door.portals.includes(this.doorPass) : facing(this.me) && !this.villaHolds(door.portalInFront(this.me.tile)!);
      let open = mine || door.held(time) || door.portals.some((p) => this.residents.usesDoor(p.x, p.y));
      if (!open) {
        for (const avatar of this.others.values()) {
          if (facing(avatar)) {
            open = true;
            break;
          }
        }
      }
      // 여닫기가 새로 정해지면 문 소리(내 근처 2칸이면 내 소리, 아니면 문 칸에서 거리로). 문마다 따로 센다.
      if (door.want(open, time)) {
        const at = door.portals[0];
        const who = at ? `walk-door:${at.x},${at.y}` : 'walk-door';
        sound.play(open ? 'door_open' : 'door_close', at && !inReach(this.me.tile, at.landing, 2) ? { at, who } : { who });
      }
      door.update(time);
    }
  }

  /** 이 문 포탈이 확인 창(빌라 빈 방) 때문에 아직 열면 안 되는지 */
  private villaHolds(portal: Portal) {
    return this.villaAsking === portal || this.villaClaimRoom(portal) !== null;
  }

  /** tile이 문 앞 칸이면 그 칸의 문 포탈. dir을 주면 그쪽으로 걸어 그 문으로 넘어갈 때만 */
  private doorInFront(tile: Tile, dir?: Dir) {
    for (const door of this.walkDoors) {
      const portal = door.portalInFront(tile);
      if (portal && (!dir || intoDoor(portal, dir))) return portal;
    }
    return undefined;
  }

  /**
   * 예전 창구 포탈이 열던 창(상점, 대장간 두 탭, 노동청, 농협, 매매, 카페 카운터, 도박장 게임)을 연다. 그런 창이면 true.
   * 2026-11-28부터는 NPC에게 말을 걸어 연다(npcs.ts). 성형외과 의사는 캐릭터 꾸미기 창을 연다(2026-12-06, 이 창을 여는 곳은 의사뿐).
   */
  private openNpcWindow(to: Portal['to'] | NpcWindow, npc: Npc | null): to is NpcWindow {
    this.workNpc = npc;
    for (const button of this.talkButtons) button.hidden = !npc;
    if (to === 'office') this.office.open();
    else if (to === 'coop') this.coop.open();
    else if (to === 'ranch-care') this.ranch?.open();
    else if (to === 'orchard-shop') this.orchard?.shop();
    else if (to === 'shop') this.shop.open();
    else if (to === 'forge-shop') this.forge.openAt('buy');
    else if (to === 'forge-anvil') this.forge.openAt('anvil');
    else if (to === 'counter') this.castle.open();
    else if (to === 'trade') this.exchange.open();
    else if (to === 'look') this.openLook();
    else if (to === 'city-grocery' || to === 'city-gift') this.cityShop?.openShop(to === 'city-grocery' ? 'grocery' : 'gift', this.session.flush());
    else if (to === 'kitchen-gear') this.gearWindow?.openGear(this.session.flush(), npc !== null);
    else if (typeof to === 'string' && to.startsWith('stall-')) this.stallWindow?.openStall(to.slice(6) as StallId, this.session.flush(), npc !== null);
    else if (isGame(to)) this.casino.open(to);
    else return false;
    return true;
  }

  /** 그 가게를 지키는 사람. 서 있지 않거나 말을 걸 수 없으면 null */
  private stallKeeper(stall: StallId) {
    return this.npcs.all.find((npc) => KEEPERS[npc.spec.id] === stall && npc.spec.name !== '') ?? null;
  }

  /** 가게에서 음식을 샀다: 내 캐릭터가 먹고, 같은 맵 사람에게 한 번 알리고, 다 먹으면 주인이 한마디 한다. */
  eatSnack({ food, npc, line }: Eaten) {
    const map = this.mapId;
    this.me.eat(food.id, eatSound, () => {
      this.myMate.did('eat');
      const keeper = this.npcs.all.find((each) => each.spec.id === npc && !this.npcs.isOut(each));
      if (!line || this.mapId !== map) return;
      if (keeper) this.npcs.sceneSay(keeper, line, npcBubbleMs(line));
      else {
        const sign = this.plays.stallSign ?? this.riverPlay.cart;
        if (sign) this.tags.say(`sign-${sign}`, line, npcBubbleMs(line));
      }
    });
    this.mates.of(this.session.profile.id)?.avatar.eat(food.id);
    this.session.sendSnack(food.id);
  }

  onSnowman(stage: number) {
    if (this.mapId === 'schoolyard') this.school?.snowman(stage);
  }

  /** 다른 사람이 음식을 먹는다 */
  onSnack(id: string, food: string) {
    this.others.get(id)?.eat(food);
    this.mates.of(id)?.avatar.eat(food);
  }

  /**
   * F로 말 걸기: 이야기 범위 안 NPC가 있으면 말을 건다. 앉아 있으면(일어나기가 먼저) 하지 않고,
   * 농장에서 가리키거나 발밑·앞에 내 일거리 칸이 있으면 농장 일이 먼저다(제가 정한 것). 말을 걸었으면 true
   */
  private talkNpcKey() {
    const npc = this.npcToTalk();
    if (npc) this.talkTo(npc);
    return npc !== null;
  }

  private npcToTalk(): Npc | null {
    if (!this.npcs.all.length || this.seated) return null;
    if (this.farm && this.farmTarget()) return null;
    const npc = this.npcs.pick(this.me.tile, this.me.gridFacing);
    return npc && !this.handier(npc) ? npc : null;
  }

  /**
   * 그 사람보다 손에 가까운 것이 있는지(2026-12-25): 망원경, 정류장, 타는 곳, 낚시할 물, 요리 설비, 앉을 자리가 맞닿아 있고 사람보다 가까우면 F는 그것이 먼저다.
   * 이야기 범위가 네 칸이라, 이것이 없으면 사람 가까이의 망원경과 타는 곳, 낚시 자리를 F로 쓸 수 없다. 같으면 사람이 먼저다.
   * 언덕과 도시의 사람(DB에 글이 있는 NPC)에게만 본다. 가게와 카페의 직업 NPC는 전처럼 사람이 먼저다(제가 정한 것). 시작마을 야영지의 동료는 누구든 견준다.
   */
  private handier(npc: Npc) {
    if (!npc.spec.sheet && this.mapId !== DEFAULT_MAP) return false;
    const me = this.me.tile;
    const limit = this.reachRank(npc.spec);
    const things = [...this.thingsBeside(), cookTileNear(this.mapId, me)];
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const tile = { x: me.x + dx, y: me.y + dy };
        if (propSeatAt(this.mapId, tile.x, tile.y) && !this.world.isOccupied(tile.x, tile.y)) things.push(tile);
      }
    }
    return things.some((thing) => thing !== undefined && this.reachRank(thing) < limit);
  }

  /** 맞닿은 정류장·타는 곳, 망원경, 해 보는 것(원정 깃발 포함), 낚시할 물 */
  private thingsBeside(): (Tile | undefined)[] {
    const me = this.me.tile;
    return [this.transit.near(me), this.sights.near(me), this.barnGap.near(me), this.plays.near(me), this.fishing.near(me, this.me.gridFacing)];
  }

  /** F로 고르는 차례(작을수록 먼저): 바라보는 칸 0, 그다음은 가로와 세로로 센 칸 수 + 1 */
  private reachRank({ x, y }: Tile) {
    const dx = x - this.me.tile.x;
    const dy = y - this.me.tile.y;
    const face = this.me.gridFacing;
    return dx === face.dx && dy === face.dy ? 0 : 1 + Math.abs(dx) + Math.abs(dy);
  }

  /** 걸음을 멈춘 자리에서 F로 말을 걸 NPC의 대화창 일러스트를 미리 읽는다(npcPortrait.ts) */
  private readyPortrait() {
    const npc = this.npcs.pick(this.me.tile, this.me.gridFacing);
    if (npc) {
      npcPortrait(talkId(npc.spec.id));
      npcAsks.ready(talkId(npc.spec.id));
    } else {
      const spec = this.residents.pick(this.me.tile, this.me.gridFacing)?.spec;
      if (spec) {
        npcPortrait(spec.id);
        npcAsks.ready(spec.id);
      }
    }
  }

  /**
   * F로 신규 주민·행인에게 인사(2026-12-11 2단계): 줍기·NPC·장작·농장·트리·가구가 먼저이고, 그다음 범위 안 주민·행인이 있으면 인사한다(제가 정한 것).
   */
  private greetResidentKey() {
    const resident = this.residentToGreet();
    if (resident) this.greetResident(resident);
    return resident !== null;
  }

  private residentToGreet(): ResidentWalker | null {
    if (this.seated) return null;
    const resident = this.residents.pick(this.me.tile, this.me.gridFacing);
    if (!resident) return null;
    // 인사 범위가 네 칸이라 정류장, 타는 곳, 망원경, 원정 깃발, 낚시할 물에 붙어 있으면 그것이 먼저다. 주민이 더 가까울 때만 인사한다(제가 정한 것).
    const limit = this.reachRank(this.residents.tileOf(resident));
    return this.thingsBeside().some((thing) => thing !== undefined && this.reachRank(thing) <= limit) ? null : resident;
  }

  private greetHint() {
    const resident = this.residentToGreet();
    if (!resident) return undefined;
    return resident.spec ? `말걸기 · ${residentName(resident.spec)}` : '인사하기';
  }

  private greetResident(resident: ResidentWalker) {
    if (resident.spec) {
      this.talkResident(resident);
      return;
    }
    this.residentGoal = null;
    const ms = this.residents.greet(resident, this.me.tile, this.time.now);
    this.crowd.bump(resident.tag, this.time.now, ms, resident.x, resident.y);
  }

  /** 주민 그림을 눌렀다: 범위 안이면 인사, 밖이면 그 주민 칸 쪽으로 걸어가 범위에 들면 인사한다. 눌렀으면 true */
  private clickResident(at: { x: number; y: number }) {
    const resident = this.residents.hit(at.x, at.y);
    if (!resident) return false;
    this.goResident(resident);
    return true;
  }

  /** 그 주민에게 걸어가 인사한다 */
  private goResident(resident: ResidentWalker) {
    if (this.seated) this.standUp();
    this.clearRoute();
    this.workGoal = null;
    this.doorGoal = null;
    this.advPending = null;
    this.npcGoal = null;
    if (this.residents.inRange(resident, this.me.tile)) {
      this.greetResident(resident);
      return;
    }
    this.walkTo(this.residents.tileOf(resident));
    const i = this.route.findIndex((tile) => this.residents.inRange(resident, tile));
    if (i >= 0 && i < this.route.length - 1) {
      this.route = this.route.slice(0, i + 1);
      this.routeGoal = this.route[i];
      this.drawRouteMarker();
    }
    this.residentGoal = resident;
    if (resident.spec) {
      npcPortrait(resident.spec.id);
      npcAsks.ready(resident.spec.id);
    }
  }

  private clickRanch(wx: number, wy: number) {
    return !!this.ranch && this.canAct && this.ranch.click(this.me.tile, wx, wy);
  }

  /**
   * NPC 그림을 눌렀다(PC 좌클릭, 휴대폰 누르기): 범위 안이면 바로 말을 걸고, 밖이면 범위 안 가장 가까운 칸(예전 창구 칸이 있으면 그 칸)까지 걸어간 뒤 말을 건다.
   * NPC를 눌렀으면 true. wx·wy가 없으면 지금 마우스 자리다. 신규 주민·행인도 본다(인사).
   */
  private clickNpc(wx?: number, wy?: number) {
    if (!this.canAct) return false;
    if (!this.npcs.all.length && !this.residents.all.length) return false;
    const at = wx === undefined || wy === undefined ? this.pointerWorld() : { x: wx, y: wy };
    // 직업 NPC가 먼저, 아니면 주민(건물 안에는 둘 다 있다, 2단계 2b)
    const npc = this.npcs.all.length ? this.npcs.hit(at.x, at.y) : undefined;
    if (!npc) return this.residents.all.length ? this.clickResident(at) : false;
    this.goNpc(npc);
    return true;
  }

  /** 그 NPC에게 걸어가 말을 건다 */
  private goNpc(npc: Npc) {
    if (this.seated) this.standUp();
    this.clearRoute();
    this.workGoal = null;
    this.doorGoal = null;
    this.advPending = null;
    if (inTalkRange(npc.spec, this.me.tile)) {
      this.talkTo(npc);
      return;
    }
    // 예전 창구 칸이 없거나 막혔으면 NPC 쪽 길에서 처음 범위에 드는 칸까지만 간다.
    const stand = npc.spec.stand;
    if (stand && this.world.isWalkable(stand.x, stand.y)) this.walkTo(stand);
    else {
      this.walkTo({ x: npc.spec.x, y: npc.spec.y });
      const i = this.route.findIndex((tile) => inTalkRange(npc.spec, tile));
      if (i >= 0 && i < this.route.length - 1) {
        this.route = this.route.slice(0, i + 1);
        this.routeGoal = this.route[i];
        this.drawRouteMarker();
      }
    }
    this.npcGoal = npc;
    npcPortrait(talkId(npc.spec.id));
    npcAsks.ready(talkId(npc.spec.id));
  }

  /**
   * 직업 NPC에게 말을 건다(F·클릭·누르기). 2026-12-12 사용자 "직원 npc들 그러니깐 업무보는 npc들도 일단 대화창이 먼저 뜨고, 작업창 열기 버튼이 있어야 한다."(PM 전달)로
   * 업무 창 대신 대화창을 먼저 열고, 업무 창은 대화창의 [업무 창으로]로 연다. NPC는 나를 돌아보고, 머리 위 말풍선은 띄우지 않는다
   * (대화창 대사와 겹침, 주민 대화창과 같음, 제가 정한 것).
   */
  private talkTo(npc: Npc) {
    this.npcGoal = null;
    this.stopWork();
    const here = (place?: JourneyPlace) => place?.map === this.mapId && (place.npc === npc.spec.id || place.npc === talkId(npc.spec.id));
    const step = here(this.escort?.end) ? this.escort : guestTasks.journeys.find(s => here(s.place));
    if (step) return void this.meetStep(step);
    // 부탁의 작업장으로 가던 길이면 이야기 없이 업무 창을 연다
    const { trail } = this;
    if (trail?.walking && trail.desk && npc.spec.id === 'labor') {
      if (trail.journey) {
        const { map } = this.goalOf(trail.journey);
        if (isMapId(map) && MAPS[map].work) {
          trail.next = map;
          return this.goToWork(map as WorkId);
        }
      }
      // 작업장에 들어서면 그 안의 일감까지 이어서 안내한다
      this.pauseTrail(trail);
      this.openNpcWindow('office', npc);
      this.office.want(trail.place?.work);
      return;
    }
    if (npc.spec.id === 'orchardist' && this.orchard?.first) {
      void this.orchard.meet();
      return;
    }
    const { orchard } = this;
    if (npc.spec.id === 'orchardist' && orchard?.tale) {
      void orchard.tell().then((shown) => { if (!shown && this.orchard === orchard) this.openJobTalk(npc); });
      return;
    }
    if (npc.spec.id === 'rancher' && this.ranch?.first) {
      void this.ranch.meet();
      return;
    }
    // 누군가와 다니는 사람이 맡은 자리: 이야기 없이 그 창을 바로 연다.
    if (this.npcs.isOut(npc)) {
      if (npc.spec.opens) this.openNpcWindow(npc.spec.opens, null);
      return;
    }
    this.openJobTalk(npc);
  }

  /** 머리 위 표시를 다음에 다시 맞출 때(ms). 이름표가 늦게 생기거나 때(아침·낮·저녁·밤)가 바뀌는 것을 이 간격으로 따라간다 */
  private npcMarksAt = 0;

  /**
   * NPC 머리 위 표시(2026-12-24): 볼 장면이 있으면 하트, 오늘 부탁한 사람이면 꾸러미, 장면의 때가 아니면 흐린 하트.
   * 이 맵에 서 있는 NPC만 보고, 바뀐 이름표만 DOM을 고친다(nametags.ts setMark).
   */
  private refreshNpcMarks(time = this.time.now) {
    this.npcMarksAt = time + NPC_MARK_MS;
    const mark = (id: string) => {
      const heart = heartBook.markOf(id, this.affinity.pointsOf(id));
      return heart === 'heart' ? heart : (!this.myMate.note && quests.book?.marks[id]) || favorBook.open(id) ? 'favor' : heart;
    };
    for (const npc of this.npcs.all) this.tags.setMark(npc.tag, mark(talkId(npc.spec.id)));
    for (const resident of this.residents.all) if (resident.spec) this.tags.setMark(resident.tag, mark(resident.spec.id));
  }

  /**
   * 대화창 뒤에 깔 게임 화면 한 장(ui/vnScreen.ts still). 다음에 그려진 화면을 STILL_WIDTH로 줄이며 살짝 흐려, 늘려 보일 때 부드럽게 번진다.
   * 말을 거는 동안 한 번만 만들고, 그 뒤로는 게임 화면을 그리지 않으므로(cover) 흐리게 하는 일이 매 프레임 들지 않는다.
   */
  private talkStill() {
    return new Promise<HTMLCanvasElement | null>((done) => {
      const cam = this.cameras.main;
      const { visible } = cam;
      cam.setVisible(true);
      this.game.events.once(Phaser.Core.Events.POST_RENDER, () => {
        cam.setVisible(visible);
        const from = this.game.canvas;
        const still = document.createElement('canvas');
        still.width = Math.min(STILL_WIDTH, from.width);
        still.height = Math.max(1, Math.round((from.height * still.width) / from.width));
        const g = still.getContext('2d');
        if (!g) {
          done(null);
          return;
        }
        g.imageSmoothingQuality = 'high';
        // 가장자리가 비치지 않게 흐려지는 만큼 넘치게 그린다. filter를 모르는 브라우저(오래된 사파리)에서는 줄인 것만으로 흐려진다.
        if ('filter' in g) g.filter = `blur(${STILL_BLUR}px)`;
        const over = STILL_BLUR * 3;
        g.drawImage(from, -over, -over, still.width + over * 2, still.height + over * 2);
        done(still);
      });
    });
  }

  private async storyAt(moment: StoryMoment, voyage: string | null, saved?: (picks: Record<string, string>) => void, returning?: Moment) {
    const world = this.world;
    const root = document.getElementById('hud');
    if (!root || this.npcTalk || anyModalOpen()) return;
    let shown = false;
    const show = (scene: HeartScene) => new Promise<Record<string,string> | null>((closed) => {
      shown = true;
      if (this.world !== world || this.traveling || this.npcTalk || anyModalOpen()) return closed(null);
      this.told = true;
      this.keys.releaseDirections();
      this.clearRoute();
      openHeartReplay(root, scene, {
        camp: true,
        skip: true,
        me: this.session.profile.nickname,
        slot: scene.slot === 'any' ? heartBook.slotNow() : scene.slot,
        portraitOf: storyPortrait,
        fond: (id) => fondOf(id)(),
        cover: (on) => this.cameras.main.setVisible(!on),
        closed,
      });
    });
    await heartBook.storyAt(moment, voyage, show, saved).catch(() => { shown = true; });
    if (!shown && this.world === world && !this.traveling) moments.arrived(returning);
  }

  private firstDayBusy = false;

  /** 첫날은 하루 횟수와 무관하다. 중간에 닫으면 완료하지 않아 다음에 같은 장면으로 들어간다. */
  async firstDay(npc: 'rancher' | 'orchardist', done: (shown: boolean) => void) {
    if (this.firstDayBusy) return;
    this.firstDayBusy = true;
    const world = this.world;
    const valid = () => this.world === world && !this.traveling && !this.npcTalk && !anyModalOpen();
    try {
      await this.session.flush();
      if (!valid()) return;
      const { data, error } = await supabase.rpc('first_day_open', { npc });
      if (!valid()) return;
      if (error && error.code !== 'PGRST202' && error.code !== '42883') return quests.failed?.();
      if (!data) return done(false);
      await this.playQuest(data, valid, () => done(true));
    } finally {
      this.firstDayBusy = false;
    }
  }

  private async playQuest(scene: MomentScene, valid: () => boolean, firstDay?: () => void) {
    const root = document.getElementById('hud');
    const world = this.world;
    if (!root) return;
    const background = talkBackdrop(this.mapId);
    const image = new Image();
    if (background.backdrop) image.src = background.backdrop;
    // 함께 나오는 사람의 그림도 미리 읽는다. 그림은 잠깐만 기다리고 창부터 연다(오는 대로 선다)
    for (const id of Object.keys(scene.cast)) storyPortrait(id);
    await Promise.race([
      Promise.all([storyPortrait(scene.npc)?.load, background.backdrop && image.decode().catch(() => undefined)]),
      new Promise((done) => window.setTimeout(done, TALK_ART_MS)),
    ]);
    const show = (page: HeartScene) => new Promise<Record<string, string> | null>(closed => {
      if (this.world !== world || this.traveling || this.npcTalk || this.myMate.note || anyModalOpen()) return closed(null);
      this.told = true;
      this.keys.releaseDirections();
      this.clearRoute();
      openHeartReplay(root, page, {
        ...background,
        brisk: true,
        me: this.session.profile.nickname,
        slot: heartBook.slotNow(),
        portraitOf: storyPortrait,
        fond: id => fondOf(id)(),
        cover: on => this.cameras.main.setVisible(!on),
        closed,
      });
    });
    if (!valid()) return;
    const picks = await show(scene);
    if (firstDay) {
      if (!picks || !valid()) return;
      const { data } = await supabase.rpc('first_day_done', { ticket: scene.ticket });
      if (!data) quests.failed?.();
      else if (valid()) firstDay();
      return;
    }
    if (!scene.quest) {
      if (!picks) return;
      const { data } = await supabase.rpc('moment_done', { ticket: scene.ticket, picks });
      if (!data) quests.failed?.();
      else for (const [id, points] of Object.entries<number>(data)) this.affinity.setPoints(id, points);
      return;
    }
    if (!picks) return quests.load();
    const result = await quests.next({ ...scene, quest: scene.quest }, picks);
    if (result?.script) await show({ ...scene, script: result.script });
    if (result) void this.afterQuest(scene.quest);
  }

  /** 대화창에 넘기는 하트 이벤트 장면: 머리 위에 하트가 뜬 NPC면 평소 대화보다 먼저 장면을 보이고, 끝까지 보면 서버에 적는다 */
  private heartIntro(id: string): NpcTalkOptions['intro'] {
    if (heartBook.markOf(id, this.affinity.pointsOf(id)) !== 'heart') {
      if (this.myMate.note || !quests.book?.marks[id]) return undefined;
      return async (screen, box, alive, place) => {
        // 처음 말을 건 사람만 친밀도 줄이 생기기를 기다린다
        if (this.affinity.pointsOf(id) === null) await this.affinity.settled(id);
        const scene = await quests.open(id, 'talk');
        if (!scene || !alive()) return false;
        for (const other of Object.keys(scene.cast)) storyPortrait(other);
        const options = { brisk: true, me: this.session.profile.nickname, slot: heartBook.slotNow(), portraitOf: storyPortrait,
          fond: (npc: string) => fondOf(npc)(), alive, place };
        const picks = await playHeartScene(screen, box, scene, options);
        if (!picks) return false;
        const result = await quests.next(scene, picks);
        if (!result && alive()) await heartNote(screen, '저장하지 못했습니다', alive);
        if (result?.script && alive()) await playHeartScene(screen, box, { ...scene, script: result.script }, options);
        if (result) void this.afterQuest(scene.quest);
        return true;
      };
    }
    return async (screen, box, alive, place) => {
      const scene = await heartBook.ready(id);
      if (!scene || !alive()) return false;
      const me = this.session.profile.nickname;
      const slot = scene.slot === 'any' ? heartBook.slotNow() : scene.slot;
      const picks = await playHeartScene(screen, box, scene, { me, slot, portraitOf: npcPortrait, fond: (npc) => fondOf(npc)(), alive, place });
      if (!picks) return false;
      const decor = await heartBook.done(scene, picks);
      const name = decor && Object.hasOwn(BLOCKS, decor) ? BLOCKS[decor as BlockId].name : '';
      // 받침이 있으면 '을', 없으면 '를'
      const code = name.charCodeAt(name.length - 1) - 0xac00;
      const particle = code >= 0 && code <= 11171 && code % 28 === 0 ? '를' : '을';
      if (name && alive()) await heartNote(screen, `'${name}'${particle} 받았습니다.`, alive);
      return true;
    };
  }

  /** 도감 '추억'에서 본 장면을 다시 본다(아무것도 바뀌지 않음) */
  async replayHeart(npc: string, seq: number) {
    const root = document.getElementById('hud');
    if (!root || this.npcTalk || anyModalOpen()) return;
    if (seq === 0 && npc.startsWith('visitor_')) {
      const { replayJourney } = await import('./landmarkGuests/journey');
      if (await replayJourney(this.guestHost(), npc)) return;
    }
    const scene = await heartBook.again(npc, seq);
    if (!scene || this.npcTalk || anyModalOpen()) return;
    this.keys.releaseDirections();
    openHeartReplay(root, scene, {
      me: this.session.profile.nickname,
      slot: scene.slot === 'any' ? heartBook.slotNow() : scene.slot,
      portraitOf: npcPortrait,
      fond: (id) => fondOf(id)(),
      cover: (on) => this.cameras.main.setVisible(!on),
    });
  }

  /** 서버 시각(ms): 친밀도 함수가 잰 차이, 받기 전에는 펫 상태가 잰 차이(F-05) */
  private serverNow() {
    return this.affinity.now(this.petCare?.serverSkew ?? 0);
  }

  /** 업무 창의 [이야기](F-31): 업무 창을 닫고 그 창을 연 직업 NPC와 대화창을 연다. */
  private talkFromWork() {
    const npc = this.workNpc;
    if (!npc || !this.npcs.all.includes(npc) || this.npcTalk) return;
    this.office.close();
    this.shop.close();
    this.cityShop?.close();
    this.stallWindow?.close();
    this.gearWindow?.close();
    this.coop.close();
    this.forge.close();
    this.castle.close();
    this.exchange.close();
    this.casino.close();
    this.openJobTalk(npc);
  }

  /** 사람이 지키는 가게 창(cityShop)의 [이야기]: main.ts가 단추에 건다 */
  talkFromCityShop() {
    this.talkFromWork();
  }

  /** 직업 NPC 대화창: 큰 얼굴·직함·하트·대사 한 줄과 [업무 창으로](그 NPC의 원래 업무 창). 친밀도는 주민과 같은 규칙(그날 처음 열 때 +3). */
  private openJobTalk(npc: Npc) {
    this.endTrail(talkId(npc.spec.id));
    const root = document.getElementById('hud');
    if (!root || this.npcTalk || anyModalOpen() || !this.npcs.all.includes(npc)) return;
    this.npcs.hold(npc, true);
    this.npcs.lookAt(npc, this.me.tile);
    let handle: NpcTalkHandle | null = null;
    const id = talkId(npc.spec.id);
    const { opens } = npc.spec;
    const start = this.affinity.talk(id, (points, gain) => {
      if (handle?.isOpen) handle.setPoints(points, gain);
      // 친밀도가 올라 할인 단계가 바뀔 수 있다. [업무 창으로]를 바로 눌렀으면 가게 창이 오르기 전 점수로 견적을 받았을 수 있어 한 번 더 받는다.
      void this.economy.refreshDiscountsAgain();
    });
    const intro = this.heartIntro(id);
    const favor = npcFavor(this.affinity, this.economy, id, (earned) => {
      this.hud.toast(`+${goldText(earned)}`);
      void this.economy.refreshDiscountsAgain();
    });
    const { lines, asked } = this.opening(id, !!intro || !!favor, () => [this.npcs.dialogLine(npc.spec.id, start.points, start.firstToday, this.serverNow(), this.metInStory(id) || (!start.first && this.sharedQuest(id)))]);
    this.keys.releaseDirections();
    handle = openNpcTalk(root, {
      title: npc.spec.name,
      me: this.session.profile.nickname,
      points: start.before,
      lines,
      asked,
      face: jobNpcFace(this, npc.spec),
      portrait: npcPortrait(id),
      ...talkBackdrop(this.mapId),
      still: () => this.talkStill(),
      cover: (on) => this.cameras.main.setVisible(!on),
      fond: fondOf(id),
      // 선물로 오른 친밀도도 할인 단계를 바꿀 수 있다
      // DB에 글이 있는 NPC(hillNpcs.ts)는 가게를 열어도 이야기만 하는 NPC로 친다(서버 content_npcs.kind 'resident')
      gift: npcGift(this.affinity, this.economy, id, npc.spec.opens && !npc.spec.sheet ? 'job' : 'resident', () => void this.economy.refreshDiscountsAgain()),
      // AI 대화(선택지, 직접 쓴 말)로 바뀐 친밀도도 할인 단계를 바꿀 수 있다(내려가면 할인도 내려감, 사용자 결정 12-18)
      ai: npcAiTalk(this.aiTalk, this.affinity, id, this.snowing(), () => void this.economy.refreshDiscountsAgain()),
      intro,
      favor,
      // 언덕 맵 NPC(hillNpcs.ts)는 업무 창이 없다
      toWork: opens && (() => {
        if (this.npcs.all.includes(npc) && this.canAct) this.openNpcWindow(opens, npc);
      }),
      workLabel: npc.spec.workLabel,
      together: this.togetherWith(id, start.points),
      closed: () => {
        this.npcs.hold(npc, false);
        this.npcTalk = null;
        this.talkingNpc = null;
      },
    });
    this.npcTalk = handle;
    this.talkingNpc = npc;
  }

  private readonly storyContacts = new Set<string>();

  private contactKey(id: string) {
    return `guest-talk-${this.session.profile.id}-${id}`;
  }

  private metInStory(id: string) {
    if (this.storyContacts.has(id)) return true;
    try { return localStorage.getItem(this.contactKey(id)) === '1'; } catch { return false; }
  }

  /** 그 사람이 나온 부탁을 하는 중이거나 끝냈다 */
  private sharedQuest(id: string) {
    const { active = [], done = [] } = quests.book ?? {};
    return [...active, ...done].some((q) => Object.hasOwn(q.cast, id));
  }

  /** 부탁의 장면이 끝났다: 남은 일이 있으면 지금 가는 일로 두고(걷지는 않는다), 다 했으면 한 줄로 알린다 */
  private async afterQuest(id: string) {
    const gain = this.questGain;
    this.questGain = '';
    await quests.fresh;
    const next = quests.book?.active.find((q) => q.id === id);
    if (next) {
      if (gain) this.tellSoon(() => this.hud.toast(gain));
      return this.aimQuest(next, false);
    }
    const ended = quests.book?.done.find((q) => q.id === id);
    if (!ended) return;
    this.tellSoon(() => this.hud.toast('부탁을 마쳤습니다', [ended.title, gain].filter(Boolean).join(' · '), true, QUEST_TOAST_MS));
    if (this.trail?.key === id) this.endTrail();
    this.nextQuest();
  }

  /** 부탁 하나를 마쳤다: 남은 부탁을 위쪽 한 줄에 이어서 보인다(걷지는 않는다). 알리러 갈 것이 먼저다 */
  private nextQuest() {
    for (const quest of [...(quests.book?.active ?? [])].sort((a, b) => +b.ready - +a.ready)) {
      if (this.trail) return;
      this.aimQuest(quest, false);
    }
  }

  /** 부탁의 장면에서 받은 것. 알림은 대화창이 닫힌 뒤에 한다(afterQuest) */
  private questGain = '';
  /** 창이나 대화에 가리지 않을 때 보일 알림들 */
  private readonly laterNotes: (() => void)[] = [];

  private tellSoon(note: () => void) {
    this.laterNotes.push(note);
    this.pressMarks?.soon();
  }

  /** 화면이 비었으면 미뤄 둔 알림을 보인다. 느낌표를 다시 물을 때마다 본다 */
  private tellLater() {
    if (!this.laterNotes.length || this.npcTalk || anyModalOpen() || this.traveling || !this.canAct || isRunMap(this.mapId)) return;
    for (const note of this.laterNotes.splice(0)) note();
  }

  /** 부탁마다 지난번에 본 목표와, 그것을 다 했는지 */
  private readonly questSeen = new Map<string, { goals: string; ready: boolean }>();

  /** 하던 목표를 막 다 했다: 알리고, 다른 길을 걷는 중이 아니면 찾아갈 사람을 다음 자리로 둔다 */
  private watchReady() {
    const { active = [] } = quests.book ?? {};
    for (const { id, goals, ready } of active) {
      const now = { goals: goals.map((g) => `${g.kind}:${g.id ?? g.label}:${g.count}`).join(), ready };
      const old = this.questSeen.get(id);
      this.questSeen.set(id, now);
      if (!ready || !old || old.ready || old.goals !== now.goals) continue;
      const gathered = goals.every((g) => g.kind === 'item');
      this.tellSoon(() => {
        const quest = quests.book?.active.find((q) => q.id === id);
        if (!quest?.ready) return;
        this.hud.toast(gathered ? '다 모았습니다' : '할 일을 마쳤습니다', todoLine(quest), true, QUEST_TOAST_MS);
        if (!this.trail?.walking && !this.trailStory) this.aimQuest(quest, false);
      });
    }
  }

  /** 대화창 첫마디: 미리 받아 둔 물음이 있으면 그것(net/npcAsks.ts), 없거나 장면·부탁이 먼저면 평소 인사말 */
  private opening(id: string, busy: boolean, usual: () => readonly string[]): Pick<NpcTalkOptions, 'lines' | 'asked'> {
    const ask = busy ? null : npcAsks.take(id);
    if (!ask) return { lines: usual() };
    return { lines: [ask.text], asked: { answers: ask.answers, chosen: (answer) => npcAsks.done(ask.id, answer) } };
  }

  /** 지금 맵에 눈이 내리나(AI 대화 프롬프트의 snow, 크리스마스 눈 맵) */
  private snowing() {
    return SNOW_MAPS.has(this.mapId);
  }

  /**
   * 신규 주민과 대화창(3단계, F-31): F·클릭·누르기로 바로 연다. 열린 동안 이 화면에서 그 주민이 멈춰 나를 보고, 닫으면 일정 자리로 돌아간다.
   * 행인은 대화창 없이 말풍선 인사(greetResident).
   */
  private talkResident(resident: ResidentWalker) {
    const spec = resident.spec;
    const root = document.getElementById('hud');
    const name = spec && residentName(spec);
    if (!spec || !name || !root || this.npcTalk || anyModalOpen()) return;
    this.endTrail(spec.id);
    this.residentGoal = null;
    this.stopWork();
    this.keys.releaseDirections();
    this.residents.hold(resident, this.me.tile, this.time.now);
    let handle: NpcTalkHandle | null = null;
    const start = this.affinity.talk(spec.id, (points, gain) => {
      if (handle?.isOpen) handle.setPoints(points, gain);
    });
    const intro = this.heartIntro(spec.id);
    const favor = npcFavor(this.affinity, this.economy, spec.id, (earned) => void this.hud.toast(`+${goldText(earned)}`));
    const { lines, asked } = this.opening(spec.id, !!intro || !!favor, () => this.residents.dialog(resident, start.points, start.first));
    handle = openNpcTalk(root, {
      title: name,
      me: this.session.profile.nickname,
      points: start.before,
      lines,
      asked,
      face: residentFace(this, spec.id),
      portrait: npcPortrait(spec.id),
      ...talkBackdrop(this.mapId),
      still: () => this.talkStill(),
      cover: (on) => this.cameras.main.setVisible(!on),
      fond: fondOf(spec.id),
      gift: npcGift(this.affinity, this.economy, spec.id, 'resident'),
      ai: npcAiTalk(this.aiTalk, this.affinity, spec.id, this.snowing()),
      intro,
      favor,
      together: this.togetherWith(spec.id, start.points),
      closed: () => {
        this.npcTalk = null;
        this.residents.release(resident, this.time.now);
      },
    });
    this.npcTalk = handle;
  }

  /** 이 문 포탈이 달린 문 */
  private doorOf(portal: Portal) {
    return this.walkDoors.find((door) => door.portals.includes(portal));
  }

  /**
   * 문 앞 칸에서 문으로 넘어가기 시작한다(문을 보고 선다). 문이 다 열리면 advanceDoorPass가 들어간다.
   * 빌라 빈 방 문이고 내 방이 없으면 먼저 '내 방으로 하기' 창을 띄운다(asked: 창에서 들어가기를 골라 다시 부름).
   */
  private startDoorPass(portal: Portal, asked = false) {
    const room = asked ? null : this.villaClaimRoom(portal);
    if (room !== null) {
      this.clearRoute();
      this.doorGoal = null;
      this.me.face(portal.x - this.me.tile.x, portal.y - this.me.tile.y);
      this.askVillaClaim(portal, room);
      return;
    }
    this.clearRoute();
    this.workGoal = null;
    this.advPending = null;
    this.doorGoal = null;
    this.stopWork();
    this.me.face(portal.x - this.me.tile.x, portal.y - this.me.tile.y);
    if (isLandmarkRoom(portal.to)) {
      const sprites = roomSprites(portal.to).flatMap(spriteViews).filter((name) => !hasSprite(name));
      if (sprites.length) void ensureSprites(sprites);
    }
    this.doorPass = portal;
  }

  /**
   * 문으로 넘어가는 중(advancePlayer가 매 프레임 부름): 문이 다 열리면 문 칸으로 한 걸음 들어가며 화면을 어둡게 하고 맵을 옮긴다.
   * 건너편에서는 짝 문(같은 차례의 문 칸)에 나타나 문이 열린 채로 문 앞 칸까지 한 걸음 걸어 나오고, 250ms 뒤 문이 닫힌다(디자인 balcony-door.json).
   * 서버에 저장하는 내 자리는 건너편 문 앞 칸이다.
   */
  private advanceDoorPass() {
    const portal = this.doorPass!;
    const door = this.doorOf(portal);
    const back = portalsOf(portal.to as MapId).filter((p) => p.door && p.to === this.mapId);
    if (!door || !back.length) {
      this.doorPass = null;
      return;
    }
    if (this.me.moving || !door.isOpen) return;
    const other = back[Math.min(door.portals.indexOf(portal), back.length - 1)];
    this.moveTo({ x: portal.x, y: portal.y }, WALK_DOOR_STEP_MS, 'walk');
    this.travel(
      portal.to as MapId,
      () => {
        this.doorPass = null;
        this.me.teleport({ x: other.x, y: other.y });
        this.mates.of(this.session.profile.id)?.from({ x: other.x, y: other.y });
        this.doorOf(other)?.showOpen(this.time.now + WALK_DOOR_STEP_MS + WALK_DOOR_HOLD_MS);
        this.moveTo(other.landing, WALK_DOOR_STEP_MS, 'walk');
        this.me.face(other.landing.x - other.x, other.landing.y - other.y);
      },
      other.landing,
    );
  }

  /**
   * 휴대폰에서 문 그림을 눌렀다: 그 문 칸(누른 곳에 가까운 쪽)의 문 앞 칸으로 걸어가 넘어간다. 이미 문 앞 칸이면 바로 넘어간다. 문을 눌렀으면 true
   */
  private tapWalkDoor(wx: number, wy: number, landmarkOnly = false) {
    if (this.sameWalk) return false;
    const door =
      this.exitAt(wx, wy) ??
      this.walkDoors.find((d) => this.onDoor(d, wx, wy) && (!landmarkOnly || d === this.exitDoor || isLandmarkRoom(this.mapId) || isLandmarkRoom(d.portals[0]?.to))) ??
      // 건물의 이름, 문이 안 보이는 방향에서는 건물 그 자체: 어느 방향에서나 들어갈 수 있다.
      (landmarkOnly ? undefined : this.doorSigns.find(({ tag, door: d, base }) => (tag && this.tagAt(tag, wx, wy)) || (!d.images[0].visible && this.onBase(base, wx, wy)))?.door);
    if (!door) return false;
    if (this.seated) this.standUp();
    this.goDoor(door, wx);
    return true;
  }

  /**
   * 맵 좌표가 그 문을 누른 것인지. 앞벽의 나가는 문은 방 안쪽을 가리고 서므로 그림이 있는 자리만 문이다: 아치 둘레로 보이는 바닥을 누르면 그 바닥으로 걷는다.
   * 내가 뒤에 있어 문이 비쳐 보이는 동안에는 비친 바닥이 먼저다(문 바로 앞 칸은 문).
   */
  private onDoor(door: WalkDoor, wx: number, wy: number) {
    if (!door.contains(wx, wy)) return false;
    if (!door.portals[0]?.front) return true;
    const [image] = door.images;
    if (!this.imageHit(image, wx, wy)) return false;
    if (image.alpha >= 1) return true;
    const { gx, gy } = this.groundAtPoint(wx, wy);
    const x = Math.floor(gx);
    const y = Math.floor(gy);
    return !this.world.isWalkable(x, y) || door.portals.some(({ landing }) => landing.x === x && landing.y === y);
  }

  /** 맵 좌표의 땅이 그 건물의 바닥인지 */
  private onBase({ x, y, w, d }: Building, wx: number, wy: number) {
    const { gx, gy } = this.groundAtPoint(wx, wy);
    return gx >= x && gx < x + w && gy >= y && gy < y + d;
  }

  /** 맵 좌표에 이름표가 보이는지. 이름표는 화면 크기 그대로라 화면 자리로 본다 */
  private tagAt(tag: string, wx: number, wy: number) {
    const { worldView, zoom } = this.cameras.main;
    return this.tags.hit(tag, (wx - worldView.x) * zoom, (wy - worldView.y) * zoom);
  }

  /** 포탈과 길 끝의 고리나 그 이름을 눌렀다: 그 칸까지 걸어가 넘어간다. 무기를 들고 싸우는 맵의 마우스는 공격이 먼저다. */
  private tapRing(wx: number, wy: number, touch: boolean) {
    if (this.sameWalk) return false;
    if (!touch && this.inventory.selectedArm && (this.mapId === 'forest' || isAdventure(this.mapId))) return false;
    const ring = this.portalSprites.find(
      ({ portal, image, tag, exit }) =>
        !exit && image.visible && ((Math.abs(wx - image.x) < 24 && wy > image.y - 22 && wy < image.y + 13) || this.tagAt(tag, wx, wy) || this.tagAt(`way-${portal.to}`, wx, wy)),
    );
    if (!ring) return false;
    if (this.seated) this.standUp();
    const { x, y } = ring.portal;
    this.walkTo({ x, y });
    return this.route.length > 0;
  }

  /** 문 앞 칸이면 지나가고, 아니면 wx에 가까운 문 앞 칸까지 걸어가서 지나간다 */
  private goDoor(door: WalkDoor, wx: number) {
    const here = door.portalInFront(this.me.tile);
    if (here) {
      this.startDoorPass(here);
      return;
    }
    const near = (p: Portal) => Math.abs(tileCenter(p.landing.x, p.landing.y).x - wx);
    const goal = [...door.portals].sort((a, b) => near(a) - near(b))[0];
    this.walkTo(goal.landing);
    if (this.route.length) this.doorGoal = goal;
  }

  /** 맵 좌표가 나가는 문 앞의 고리나 그 위 이름이면 그 문. 이름은 화면 크기 그대로라 배율로 나눠 본다 */
  private exitAt(wx: number, wy: number) {
    const { zoom } = this.cameras.main;
    return this.portalSprites.find(({ exit, image, tag }) => {
      if (!exit || !image.visible) return false;
      if (Math.abs(wx - image.x) < 24 && wy > image.y - 22 && wy < image.y + 13) return true;
      const { w, h } = this.tags.size(tag);
      const up = image.y - EXIT_TAG_HEIGHT - this.tags.rise(tag) / zoom - wy;
      return Math.abs(wx - image.x - this.tags.nudged(tag) / zoom) < w / 2 / zoom + 4 && up > -8 && up < h / zoom + 6;
    })?.exit;
  }

  /** 느낌표를 붙일 곳(pressMarks.ts). 누를 것을 새로 만들면 여기에 한 줄을 더한다 */
  private presses(): Press[] {
    this.tellLater();
    if (this.traveling || this.transit.locked) return [];
    const story = this.findStory();
    const list = [
      ...guestTasks.journeys.flatMap(step => step.id !== this.escort?.id && step.place.map === this.mapId ? this.stepPress(step, step.place) ?? [] : []),
      ...(this.eventRoom?.presses() ?? []),
      ...this.landmarkPresses(),
      ...(this.looks?.presses() ?? []),
      ...this.sights.presses(),
      ...this.barnGap.presses(),
      ...this.plays.presses(),
      ...this.transit.presses(),
      ...this.mine.presses(),
      ...this.firePresses(),
    ];
    return story ? [story, ...list.filter((press) => press.id !== story.id)] : list;
  }

  /** 안에 아직 안 본 것이 남은 명소 건물의 바깥문 */
  private landmarkPresses(): Press[] {
    const next = this.eventRoom?.nextRoom;
    if (next) return [this.doorPress(next)].filter((press) => !!press);
    if (isLandmarkRoom(this.mapId) || !landmarkBook.loaded) return [];
    return this.walkDoors.flatMap(({ portals }) => {
      const site = portals.length ? this.landmarkSites?.[portals[0].to]?.site : undefined;
      if (!site || (landmarkBook.pages.find((page) => page.id === site)?.seen.length ?? 0) >= LANDMARK_EVENTS) return [];
      return this.doorPress(portals[0].to) ?? [];
    });
  }

  /** 이 맵에서 그리로 넘어가는 계단이나 문 */
  private doorPress(to: string): Press | undefined {
    const id = `door:${to}`;
    const stair = this.world.portals.find((p) => !p.door && p.to === to);
    if (stair) return { id, x: stair.x, y: stair.y, lift: 48, seen: false, press: () => this.walkTo(stair) };
    const door = this.walkDoors.find(({ portals }) => portals[0]?.to === to);
    if (!door) return undefined;
    const { portals, images } = door;
    const x = (portals[0].x + portals[portals.length - 1].x) / 2;
    const y = (portals[0].y + portals[portals.length - 1].y) / 2;
    const top = Math.min(...images.map((image) => image.getTopLeft().y));
    return {
      id, x, y, lift: tileCenter(x, y).y - top + 4, seen: false,
      foot: portals[0].landing,
      press: () => this.goDoor(door, tileCenter(x, y).x),
    };
  }

  /** 트리 꾸미기와 캠프파이어의 불 */
  private firePresses(): Press[] {
    if (XMAS && this.mapId === DEFAULT_MAP && this.xmasTree) {
      const [{ x, y }] = XMAS_STAND;
      return [{ id: 'plains:tree', x, y, lift: 44, press: () => this.goTree() }];
    }
    if (this.mapId !== 'campfire' || this.fuelBusy || this.time.now - this.lastFuelAt < FUEL_GAP_MS) return [];
    return [{ id: 'campfire:fuel', x: 23, y: 23, lift: 56, press: () => this.goFuel() }];
  }

  /** 느낌표를 눌렀다: 그것을 누른 것과 같다(걸어가서 그 일을 한다) */
  private tapMark(wx: number, wy: number, touch: boolean) {
    const { worldView, zoom } = this.cameras.main;
    const at = { x: (wx - worldView.x) * zoom, y: (wy - worldView.y) * zoom, until: this.time.now + SAME_TAP_MS };
    const last = this.storyTap;
    // 다음 자리를 누르면 걷느라 화면이 움직인다. 거듭 누른 것이 옆의 바닥으로 새지 않게 한 번으로 본다
    if (last && this.time.now < last.until && Math.hypot(at.x - last.x, at.y - last.y) < SAME_SPOT_PX) {
      if (this.trailFirst) this.goTrail();
      return true;
    }
    const mark = this.pressMarks?.at(wx, wy, touch);
    this.storyTap = mark?.next && at;
    if (!mark) return false;
    if (mark.next && this.trailFirst) this.goTrail();
    else this.pressPlace(mark);
    return true;
  }

  /** 하던 걸음과 앉은 자리를 정리하고 그것을 누른다 */
  private dropGoals() {
    this.doorGoal = this.npcGoal = this.residentGoal = this.seatGoal = this.workGoal = this.mobGoal = null;
    this.treeGoal = this.fuelGoal = false;
  }

  private pressPlace(mark: Press) {
    this.dropGoals();
    if (this.seated && !this.plays.seatHint()) this.standUp();
    mark.press();
    this.storyWalk = !!mark.next && this.route.length > 0;
  }

  private landmarkDoor() {
    if (!this.walkDoors.length) return undefined;
    const portal = this.doorInFront(this.me.tile);
    return portal && (this.exitDoor?.portals.includes(portal) || isLandmarkRoom(this.mapId) || isLandmarkRoom(portal.to)) ? portal : undefined;
  }

  private landmarkKey() {
    const door = this.landmarkDoor();
    if (!door) return false;
    this.startDoorPass(door);
    return true;
  }

  /** 문을 열거나 닫는다: 반쯤 열린 그림을 0.15초 보인 뒤 끝 그림으로 바꾼다. 총알은 바로 그 상태를 따른다. */
  private setDoor(door: { x: number; y: number; z: number; open: boolean; half: boolean }, open: boolean) {
    door.open = open;
    const who = `door:${door.x},${door.y}`;
    sound.play(open ? 'door_open' : 'door_close', inReach(this.me.tile, door) ? { who } : { at: door, who });
    door.half = true;
    this.world.setDoorOpen(door.x, door.y, open);
    const redress = () => {
      const id = this.world.blockAtLevel(door.x, door.y, door.z);
      const image = this.blockImages.get(`${door.x},${door.y},${door.z}`);
      if (id && isDoor(id) && image) this.dressBlock(image, id, door.x, door.y, door.z);
    };
    redress();
    const { mapId } = this;
    this.time.delayedCall(DOOR_HALF_MS, () => {
      // 그사이 다시 여닫혔으면 나중 것이 끝낸다.
      if (mapId !== this.mapId || this.doors.get(`${door.x},${door.y}`) !== door || door.open !== open) return;
      door.half = false;
      redress();
    });
  }

  private audience() {
    const guests: { x: number; y: number; image: HTMLCanvasElement }[] = [];
    const draw = (person: Avatar, x: number, y: number) => {
      const frame = this.textures.getFrame(person.sprite.texture.key, 'sitFloorBack');
      if (!frame) return;
      const image = document.createElement('canvas');
      image.width = frame.cutWidth;
      image.height = frame.cutHeight;
      image
        .getContext('2d')!
        .drawImage(
          frame.source.image as CanvasImageSource,
          frame.cutX,
          frame.cutY,
          image.width,
          image.height,
          0,
          0,
          image.width,
          image.height,
        );
      guests.push({ x, y, image });
    };
    const seats = [1, 2, 3, 4, 5, 9, 10, 11, 12, 13];
    for (const person of this.others.values()) {
      const x = person.tile.x - 15,
        y = (person.tile.y - 19) / 2;
      if (seats.includes(x) && Number.isInteger(y) && y >= 0 && y < 6) draw(person, x, y);
    }
    const me = this.me.tile.x - 15,
      row = (this.me.tile.y - 19) / 2;
    for (const { avatar } of this.mates.mine(this.session.profile.id)) {
      const beside = [me + 1, me - 1].find((x) => seats.includes(x) && !guests.some((g) => g.x === x && g.y === row));
      if (beside !== undefined) draw(avatar, beside, row);
    }
    return guests;
  }

  private placedPiano(tile: Tile) {
    const owner = this.world.ownerOf(tile.x, tile.y) ?? { ...tile, z: this.world.heightAt(tile.x, tile.y) - 1 };
    return owner.z >= 0 && String(this.world.blockAtLevel(owner.x, owner.y, owner.z)).startsWith('rd_piano_upright');
  }

  /**
   * 맞닿은 칸(여덟 칸과 내 칸 위 천장)의 가구를 쓴다(room-rules.md 2절): 앉기·눕기, 등 켜고 끄기, 커튼 여닫기, 상자 열기.
   * 여럿이면 바라보는 쪽, 그다음 가까운 것(가로·세로가 대각선보다 먼저). only를 주면 그 칸만 본다(휴대폰 누르기).
   * 앉았거나 누웠으면 일어난다. 쓴 것이 있으면 true
   */
  private useFurniture(only?: Tile) {
    if (this.seated) {
      this.standUp();
      return true;
    }
    if (this.me.moving) return false;
    const tiles = this.tilesInReach();
    if (VIEW3D_ON) {
      if (!only && this.plays.pianoKey()) return true;
      if (isTower(this.mapId)) {
        const piano = tiles.find((t) => (!only || (only.x === t.x && only.y === t.y)) && this.placedPiano(t));
        if (piano) {
          this.plays.show({
            id: this.mapId === 'school_music' ? 'school-piano' : 'piano',
            kind: 'piano',
            name: '피아노',
            cells: [[piano.x, piano.y]],
            stand: [piano.x, piano.y],
            arg: 1,
          });
          return true;
        }
      }
    }
    for (const tile of only ? [only] : tiles) if (this.freePropSeat(tile)) return this.sitOn(tile, 'sit');
    if (!isTower(this.mapId)) return false;
    for (const tile of only ? [only] : tiles) {
      if (this.mapId === 'annex' && tile.x === ANNEX_SWITCH.x && tile.y === ANNEX_SWITCH.y) return this.flipRoomLight();
      const use = this.usableAt(tile);
      if (!use) continue;
      if (use.kind === 'seat') return this.sitOn(tile, use.pose);
      if (use.kind === 'toggle') return this.toggleBlock(use.x, use.y, use.z, use.next);
      this.openBox(use.x, use.y, use.z);
      return true;
    }
    return false;
  }

  /** 내 칸과 맞닿은 여덟 칸을 F가 고르는 차례로 */
  private tilesInReach() {
    const me = this.me.tile;
    const tiles: Tile[] = [];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) tiles.push({ x: me.x + dx, y: me.y + dy });
    return tiles.sort((a, b) => this.reachRank(a) - this.reachRank(b));
  }

  /** 맵 소품 자리(시작마을 캠프파이어 통나무, 캠프파이어 맵 통나무·의자, 2026-11-28): 블록이 아니라 맵 자료로 앉는다. 남이 앉은 자리는 건너뛴다. */
  private freePropSeat({ x, y }: Tile) {
    // 자리 칸에 블록이 있으면 앉지 않는다(1층 카페, 2026-12-12 B2 '블록이 올라간 자리에는 못 앉음').
    if (!propSeatAt(this.mapId, x, y) || this.world.isOccupied(x, y)) return false;
    for (const { tile } of this.others.values()) if (tile.x === x && tile.y === y) return false;
    return true;
  }

  /** F 안내(nextUse): useFurniture가 할 일의 이름 */
  private furnitureHint(): string | undefined {
    if (this.seated) return '일어나기';
    if (this.me.moving) return undefined;
    const tiles = this.tilesInReach();
    if (VIEW3D_ON && isTower(this.mapId) && tiles.some((t) => this.placedPiano(t))) return '피아노 치기';
    if (tiles.some((tile) => this.freePropSeat(tile))) return '앉기';
    if (!isTower(this.mapId)) return undefined;
    for (const tile of tiles) {
      const use = this.usableAt(tile);
      if (!use) continue;
      if (use.kind === 'seat') return use.pose === 'lie' ? '눕기' : '앉기';
      if (use.kind === 'store') {
        const id = this.world.blockAtLevel(use.x, use.y, use.z);
        return id ? `열기 · ${BLOCKS[id].name}` : '열기';
      }
      return isCurtain(use.next) ? '커튼 여닫기' : isOff(use.next) ? '끄기' : '켜기';
    }
    return undefined;
  }

  /** 칸 (x, y)에서 쓸 수 있는 것: 앉는·눕는 가구(그 칸이나 그 칸을 덮은 큰 가구), 등·커튼(쌓인 것과 천장 것), 상자 */
  private usableAt({ x, y }: Tile):
    | { kind: 'seat'; pose: Posture }
    | { kind: 'toggle'; x: number; y: number; z: number; next: BlockId }
    | { kind: 'store'; x: number; y: number; z: number }
    | null {
    // 닫힌 숨은 방 칸의 것은 쓰지 않는다(보이지 않음).
    if (this.world.isVoid(x, y) && !wallCellAt(this.mapId, x, y)) return null;
    const mine = x === this.me.tile.x && y === this.me.tile.y;
    const height = this.world.heightAt(x, y);
    const owner = this.world.ownerOf(x, y);
    const levels: (Tile & { z: number })[] = [];
    for (let z = height - 1; z >= 0; z--) levels.push({ x, y, z });
    if (owner) levels.push(owner);
    const ceil = this.world.ceilAt(x, y);
    if (ceil) levels.push({ x: ceil.x, y: ceil.y, z: CEIL_Z });
    for (const level of levels) {
      const id = this.world.blockAtLevel(level.x, level.y, level.z);
      if (!id) continue;
      const next = toggleOf(id);
      if (next) return { kind: 'toggle', ...level, next };
      if (mine) continue;
      const pose = seatKind(id);
      // 앉는 자리는 그 가구가 그 칸의 맨 위(위에 올린 것이 없음)일 때만이다.
      if (pose && (level.z === height - 1 || (owner && level === owner && this.world.isFlatStack(x, y)))) return { kind: 'seat', pose };
      if (isStore(id)) return { kind: 'store', ...level };
    }
    return null;
  }

  /** 가구 칸에 앉거나 눕는다. 한 칸에 한 사람이다(남이 앉은 칸이면 쓰지 않음). 캐릭터 칸을 그 가구 칸으로 옮긴다(room-rules.md 4.1). */
  private sitOn(seat: Tile, kind: Posture) {
    // 누울 자리는 가구마다 하나다: 그 가구가 차지한 칸에 누가 있으면 쓰지 않는다.
    const owner = this.world.ownerOf(seat.x, seat.y) ?? { ...seat, z: this.world.heightAt(seat.x, seat.y) - 1 };
    const furniture = this.world.blockAtLevel(owner.x, owner.y, owner.z);
    const area = furniture && kind === 'lie' ? footprintOf(furniture, owner.x, owner.y) : { x0: seat.x, y0: seat.y, a: 1, b: 1 };
    for (const { tile } of this.others.values()) {
      if (tile.x >= area.x0 && tile.x < area.x0 + area.a && tile.y >= area.y0 && tile.y < area.y0 + area.b) return true;
    }
    this.stopWork();
    this.clearRoute();
    this.seated = { kind, from: { ...this.me.tile }, seat: { ...seat } };
    if (VIEW3D_ON && this.mapId === 'arts_stage' && kind === 'sit') {
      const token = this.seated;
      this.time.delayedCall(600, () => {
        if (this.seated === token && this.canAct && !this.plays.isOpen) this.plays.seatKey();
      });
    }
    this.me.face(seat.x - this.me.tile.x, seat.y - this.me.tile.y);
    this.me.teleport(seat);
    sound.play('sit');
    this.applyPose(this.me, kind);
    if (kind === 'sit') this.myMate.did('seat');
    this.session.sendMove(seat.x, seat.y, 0);
    this.drawRange();
    return true;
  }

  /** 일어나 들어온 칸에 선다. 그 칸이 막혔으면 둘레의 걸을 수 있는 칸에 선다. */
  private standUp() {
    const seated = this.seated;
    if (!seated) return;
    let to: Tile | null = seated.from;
    if (!this.world.isWalkable(to.x, to.y)) {
      to = null;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) if (this.world.isWalkable(seated.seat.x + dx, seated.seat.y + dy)) to = { x: seated.seat.x + dx, y: seated.seat.y + dy };
      }
    }
    // 맵 소품 자리에서 둘레가 모두 막혔으면 앉은 채로 둔다(2026-12-12 1층 카페 B2 블록 규칙). 블록이 치워지면 다시 일어날 수 있다.
    // 블록 가구 자리는 예전처럼 원래 칸으로 간다(가구가 치워져 일어날 때도 있어서).
    if (!to && propSeatAt(this.mapId, seated.seat.x, seated.seat.y)) return;
    to ??= seated.from;
    this.seated = null;
    this.me.setPosture(null);
    this.me.teleport(to);
    this.session.sendMove(to.x, to.y, 0);
    this.session.saveLater(to);
    this.drawRange();
  }

  /** 맵을 옮기거나 쓰러질 때: 자리를 옮기지 않고 자세만 푼다. */
  private dropSeat() {
    if (!this.seated) return;
    this.seated = null;
    this.me?.setPosture(null);
  }

  /**
   * 캐릭터를 그 칸 가구에 앉히거나 눕힌 모습으로 그린다. 자리는 디자인 세션 5의 자리 자료(USE_SEATS: 가구 기준점에서 화면 px, 앉는 면 높이, 보는 쪽),
   * 그림은 디자인 세션 10이 다시 그린 자세 그림이다(앞·뒤 두 장을 뒤집어 네 방향, 앉는 면 5px 이하는 바닥에 앉은 그림, 눕기는 천장을 보고 반듯이).
   * 자리 자료가 없는 가구(옛 가구)는 그 칸 가운데, 가구 윗면 높이에 앞모습으로 둔다.
   * 깊이는 그 가구 바로 앞이고, 뒤로(왼쪽 위·오른쪽 위를 보고) 앉으면 가구 바로 뒤라 등받이가 사람 앞에 온다(2026-11-27 사용자 "뒤로 앉으면 가구 뒤에 그리는 코드도 넣음").
   * 코너 소파(뒤에 그리면 L자 반대쪽 등받이에 다 가려짐)와 드럼 세트(의자가 드럼보다 앞)는 뒤로 앉아도 앞에 그린다(디자인 poses-redo.md 1-2).
   */
  private applyPose(avatar: Avatar, kind: Posture) {
    const { x, y } = avatar.tile;
    const height = this.world.heightAt(x, y);
    const covered = this.world.ownerOf(x, y);
    const owner = covered && this.world.isFlatStack(x, y) ? covered : { x, y, z: height - 1 };
    const id = this.world.blockAtLevel(owner.x, owner.y, owner.z);
    // 맵 소품 자리(통나무·캠핑 의자): 소품 바닥 가운데에서 dx·dy, 앉는 면 높이 z. 깊이는 앉은 칸 깊이 ± 0.5(디자인 campfireSmall.common.seatsRule).
    const prop = id ? undefined : propSeatAt(this.mapId, x, y);
    if (prop) {
      const face = seatFace(prop, viewTurn());
      const back = face === 'NW' || face === 'NE';
      const propPose = `sit${prop.z <= 5 ? 'Floor' : ''}${back ? 'Back' : ''}` as const;
      const propFlip = face === 'SE' || face === 'NE';
      const c = gridToWorld(prop.cx, prop.cy);
      if (this.mapId === 'orchard') c.y -= this.world.groundLift(x, y);
      const { w: pw, h: ph, ax: pax, ay: pay } = lookBody().frames[propPose];
      const person = { x: Math.round(c.x + prop.dx), y: Math.round(c.y + prop.dy - prop.z), depth: propSeatDepth(this.mapId, x, y, back) };
      avatar.setPosture({
        kind,
        frame: propPose,
        x: person.x,
        y: person.y,
        originX: (propFlip ? pw - pax : pax) / pw,
        originY: pay / ph,
        flip: propFlip,
        depth: person.depth,
        pet: sitSeat({ cx: c.x, cy: c.y, spot: prop, furniture: null, person, inside: (tx, ty) => tx === x && ty === y, walkable: this.petWalkable }),
      });
      return;
    }
    // 화면 회전: 앉는 자리는 지금 보이는 방향 그림의 자리 자료다. 평면 깔개를 180도 돌려 그렸으면 자리도 180도 돌린다.
    const shown = id ? shownBlock(id) : null;
    const seat = shown ? turnSeat(USE_SEATS[shown.id], shown.turned) : undefined;
    const furnitureDepth = this.blockImages.get(`${owner.x},${owner.y},${owner.z}`)?.depth ?? depthOf(x, y);
    let pose: LookPose = kind === 'lie' ? 'lieHeadDown' : 'sit';
    let flip = false;
    let at = tileCenter(x, y);
    at.y -= this.world.supportOf(x, y, height).lift;
    // 펫 자리(pets.md 3절): 앉는 자리·눕는 자리를 정한 뒤 깊이와 함께 셈한다. 자리 자료가 없는 옛 가구는 칸 가운데에서 앞으로 앉은 것으로 본다.
    const tc = tileCenter(x, y);
    const plain = { x: Math.round(at.x), y: Math.round(at.y), lift: tc.y - at.y };
    let petAt = (depth: number): PetSeat =>
      sitSeat({ cx: tc.x, cy: tc.y, spot: { dx: 0, dy: 0, z: plain.lift, face: 'SW' }, furniture: id ?? null, person: { x: plain.x, y: plain.y, depth }, inside: (tx, ty) => tx === x && ty === y, walkable: this.petWalkable });
    if (id && seat) {
      const { x0, y0, a, b } = footprintOf(id, owner.x, owner.y);
      const c = gridToWorld(x0 + a / 2, y0 + b / 2);
      const base = c.y - this.world.supportOf(owner.x, owner.y, owner.z).lift;
      if (kind === 'lie' && seat.lie) {
        const { head, foot, z } = seat.lie;
        // 머리가 화면 위쪽이면 lieHeadUp(왼쪽 위가 그대로, 오른쪽 위는 뒤집음), 아래쪽이면 lieHeadDown(오른쪽 아래가 그대로).
        const up = head[1] < foot[1];
        const left = head[0] < foot[0];
        pose = up ? 'lieHeadUp' : 'lieHeadDown';
        flip = up ? !left : left;
        at = { x: c.x + (head[0] + foot[0]) / 2, y: base + (head[1] + foot[1]) / 2 - z };
        const lie = seat.lie;
        petAt = (depth) => lieSeat({ cx: c.x, cy: base, lie, a, b, furniture: id, person: { depth } });
      } else if (seat.sit?.length) {
        // 그 칸에서 가장 가까운 앉는 자리
        const t = tileCenter(x, y);
        const spot = [...seat.sit].sort((p, q) => Math.hypot(p.dx - (t.x - c.x), p.dy - (t.y - c.y)) - Math.hypot(q.dx - (t.x - c.x), q.dy - (t.y - c.y)))[0];
        const back = spot.face === 'NW' || spot.face === 'NE';
        pose = `sit${spot.z <= 5 ? 'Floor' : ''}${back ? 'Back' : ''}` as const;
        flip = spot.face === 'SE' || spot.face === 'NE';
        at = { x: c.x + spot.dx, y: base + spot.dy - spot.z };
        const person = { x: Math.round(at.x), y: Math.round(at.y) };
        const inside = (tx: number, ty: number) => tx >= x0 && tx < x0 + a && ty >= y0 && ty < y0 + b;
        petAt = (depth) => sitSeat({ cx: c.x, cy: base, spot, furniture: id, person: { ...person, depth }, inside, walkable: this.petWalkable });
      }
    }
    const hammock = kind === 'lie' && this.mapId === 'wreck_cabin' && !!this.eventArt.get(x + ',' + y);
    if (hammock) {
      const dir = viewDir(1, 0);
      const p = gridToWorld(x + 1, y + .5);
      at = { x: p.x, y: p.y - 14 };
      pose = 'lieHeadUp';
      flip = dir.dy !== 0;
    }
    // 보건실 침대(2 × 2, 베개가 x가 작은 쪽)
    if (kind === 'lie' && this.mapId === 'school_nurse') {
      const c = gridToWorld(ROOM_AT + 1, y);
      const foot = viewDir(1, 0);
      const up = foot.dx + foot.dy > 0;
      const left = foot.dx - foot.dy > 0;
      at = { x: c.x, y: c.y - 15 };
      pose = up ? 'lieHeadUp' : 'lieHeadDown';
      flip = up ? !left : left;
    }
    const behind = pose.endsWith('Back') && !(id && /^rd_(sofa_corner|drum_set)_/.test(id));
    const support = this.eventArt.get(x + ',' + y);
    if (support && kind === 'sit') at.y -= 7;
    const depth = support ? Math.max(furnitureDepth, ...support.map(s => s.depth)) + .5 : furnitureDepth + (behind ? -0.5 : 0.5);
    // 자세 칸과 기준점은 모든 사람이 같다(body.json, 그림은 사람마다 look-<키>의 같은 이름 칸).
    const { w, h, ax, ay } = lookBody().frames[pose];
    avatar.setPosture({ kind, frame: pose, x: Math.round(at.x), y: Math.round(at.y), originX: (flip ? w - ax : ax) / w, originY: ay / h, flip, depth, pet: petAt(depth) });
  }

  /** 펫이 설 수 있는 바닥 칸(앉은 사람 옆자리 고르기) */
  private readonly petWalkable = (x: number, y: number) => this.world.isWalkable(x, y) && !this.world.raftAt(x, y);

  /** 그 칸 통나무 자리에 나·다른 사람·떠난 친구가 있는지(신규 주민은 그때 옆에 선다, npcWalker.ts) */
  private seatTakenAt(x: number, y: number) {
    // 지운 벤치·의자(2026-12-13, townDecor.ts)는 앉지 않는다.
    if (this.mapId === DEFAULT_MAP && decorGoneAt(x, y)) return true;
    if (this.seated && this.seated.seat.x === x && this.seated.seat.y === y) return true;
    for (const other of this.others.values()) if (other.tile.x === x && other.tile.y === y) return true;
    for (const mate of this.mates.all.values()) if (mate.seated && mate.avatar.tile.x === x && mate.avatar.tile.y === y) return true;
    return this.away.occupies(x, y);
  }

  /** 앉은 칸의 가구가 치워졌으면 일어난다(나와 남 모두 자세를 푼다). */
  private checkSeats() {
    const gone = (tile: Tile) => !this.world.isOccupied(tile.x, tile.y) && !propSeatAt(this.mapId, tile.x, tile.y);
    if (this.seated && gone(this.seated.seat)) this.standUp();
    for (const [id] of this.otherPoses) {
      const avatar = this.others.get(id);
      if (!avatar || !gone(avatar.tile)) continue;
      this.otherPoses.delete(id);
      avatar.setPosture(null);
    }
  }

  /**
   * 방 전등 스위치(2026-12-02, 공유 노트 annex-light-switch-1202.md): 스위치를 세우고 마지막으로 안 상태로 그린 뒤 서버에서 다시 읽는다.
   * 꺼진 방은 실제 시각과 상관없이 바깥 저녁처럼 덮고(Daylight.force), 놓인 조명과 횃불도 바깥 저녁처럼 다룬다(Lights.setIndoor).
   */
  private showRoomSwitch() {
    if (!this.paintedArt.has(SWITCH_OFF)) {
      const art = paintLightSwitch(false);
      this.paintedArt.set(SWITCH_OFF, art);
      this.textures.addCanvas(SWITCH_OFF, art.canvas);
    }
    this.roomSwitch = this.addMapArt(SWITCH_ON, () => paintLightSwitch(true), ANNEX_SWITCH.x, ANNEX_SWITCH.y);
    // 화면을 돌리면(2026-12-07) 칸 가운데 자리와 깊이를 다시 맞춘다(그림은 앞모습 한 장이라 그대로).
    this.anchorToCell(this.roomSwitch, ANNEX_SWITCH.x, ANNEX_SWITCH.y);
    this.applyRoomDark(this.roomLightOff, false);
    void this.loadRoomLight(false);
  }

  private async loadRoomLight(fade: boolean) {
    const mapId = this.mapId;
    const off = await this.session.readRoomLight(mapId);
    if (off === null || mapId !== this.mapId) return;
    this.roomLightOff = off;
    this.applyRoomDark(off, fade);
  }

  /** 방을 어둡게(dark) 또는 밝게. 상태가 바뀔 때만 덮개·빛을 다시 고른다. fade면 시간대 바뀜과 같은 2.5초 */
  private applyRoomDark(dark: boolean, fade: boolean) {
    if (this.mapId !== 'annex') return;
    this.roomSwitch?.setTexture(dark ? SWITCH_OFF : SWITCH_ON);
    if (dark === this.roomDark) return;
    this.roomDark = dark;
    if (dark) {
      this.glows.setIndoor(false, fade);
      this.daylight.force('evening', fade);
    } else {
      this.daylight.force(null, fade);
      this.glows.setIndoor(true, fade);
    }
  }

  /** 스위치를 눌렀다: 먼저 내 화면을 바꾸고 서버에 알린다. 서버 상태가 다르면(1초 안에 남이 누름 등) 그것으로 맞춘다. */
  private flipRoomLight() {
    const now = performance.now();
    if (now - this.lastSwitchAt < ROOM_LIGHT_GAP_MS) return true;
    this.lastSwitchAt = now;
    const off = !this.roomDark;
    sound.play(off ? 'switch_off' : 'switch_on');
    this.roomLightOff = off;
    this.applyRoomDark(off, true);
    const { mapId } = this;
    void this.session.toggleRoomLight(mapId).then((result) => {
      if (mapId !== this.mapId) return;
      if (!result) {
        void this.loadRoomLight(true);
        return;
      }
      this.roomLightOff = result.off;
      this.applyRoomDark(result.off, true);
    });
    return true;
  }

  /** 스위치 그림을 눌렀다(판이 칸보다 높아 그림으로 본다): 맞닿았으면 켜고 끄고, 멀면 그 옆까지 걷는다. */
  private tapRoomSwitch(wx: number, wy: number) {
    const image = this.roomSwitch;
    if (!image || !image.getBounds().contains(wx, wy)) return false;
    if (this.seated) this.standUp();
    else if (inReach(this.me.tile, ANNEX_SWITCH)) this.flipRoomLight();
    else this.walkTo(ANNEX_SWITCH);
    return true;
  }

  /** 남이 방 전등을 켜거나 껐다(실시간). */
  onOrnament(event: string, row: unknown, old: unknown) {
    this.xmasTree?.apply(event, row, old);
  }

  onRoomLight(map: string, off: boolean) {
    if (map !== this.mapId) return;
    this.roomLightOff = off;
    if (off === this.roomDark) return;
    sound.play(off ? 'switch_off' : 'switch_on', { at: ANNEX_SWITCH });
    this.applyRoomDark(off, true);
  }

  /** 등을 켜고 끄거나 커튼을 여닫는다: 먼저 내 화면을 바꾸고 서버에 알린다(그 맵 모두에게 UPDATE로 감). 같은 사람은 0.5초에 한 번 */
  private toggleBlock(x: number, y: number, z: number, next: BlockId) {
    const now = performance.now();
    if (now - this.lastToggleAt < TOGGLE_GAP_MS) return true;
    this.lastToggleAt = now;
    const { mapId } = this;
    sound.play(toggleSfx(next));
    this.togglingMine = true;
    this.onBlockChanged({ x, y, z, id: next });
    this.togglingMine = false;
    void this.session.toggleBlock(x, y, z, next).then((ok) => {
      if (!ok && mapId === this.mapId) void this.session.syncBlocks();
    });
    return true;
  }

  /** 상자 가구를 연다(메모와 골드, room-rules.md 4.3). */
  private openBox(x: number, y: number, z: number) {
    const id = this.world.blockAtLevel(x, y, z);
    if (id) this.boxUi.open(BLOCKS[id].name, x, y, z);
  }

  /**
   * 놓는 벽 위(z − 1이 놓는 벽)에 바른 벽지: 그 벽과 같은 모양·자리에 벽지 무늬로 칠한 그림(roomArt.paperedWallTexture)을 벽 바로 앞 깊이에 덮는다.
   * 아래가 놓는 벽이 아니면(옛 자료) 숨긴다.
   */
  private dressPaperedWall(image: Phaser.GameObjects.Image, id: BlockId, x: number, y: number, z: number) {
    const wall = z > 0 ? this.world.blockAtLevel(x, y, z - 1) : undefined;
    const art = wall ? blockArt(wall) : null;
    if (!wall || art?.kind !== 'pwall') return image.setVisible(false);
    ensureRoomTextures(this);
    const mask = viewMask(this.wallMask(x, y, art.axis));
    const key = paperedWallTexture(this, art.style, mask, id, topOf(wall) ?? wallStyleHeight(art.style));
    const [, , w, h, ax, ay] = wallFrame(art.style, mask);
    const { lift, on } = this.world.supportOf(x, y, z - 1);
    const c = tileCenter(x, y);
    image.setVisible(true).setTexture(key).setOrigin(ax / w, ay / h).setPosition(c.x, c.y - lift);
    return keepDepth(image, this.depthFor(wall, x, y, z - 1, lift, on) + SUPPORT_DEPTH / 2);
  }

  /** 칸에 놓인 놓는 벽과 그 높이 */
  private placedWallAt(x: number, y: number): { id: BlockId; z: number } | null {
    const height = this.world.heightAt(x, y);
    for (let z = 0; z < height; z++) {
      const id = this.world.blockAtLevel(x, y, z);
      if (id && isWallLike(id)) return { id, z };
    }
    return null;
  }

  /**
   * 놓는 벽의 이음 모양(partition.ts NEIGHBOR 비트, 2026-11-24 코드 세션이 정함).
   * - 옆으로 지나가는 방향: 그 칸의 놓는 벽이 이 칸 쪽으로 뻗어 오면(그 벽 방향이 그쪽) 팔을 뻗어 잇는다. 나란히 지나가는 벽끼리는 잇지 않아 톱니가 없다.
   * - 제 방향: 그쪽 칸에 놓는 벽이 있으면 잇고, 비어 있으면 옆으로 이은 팔이 없을 때만 칸 끝까지 뻗는다(ㄱ자 모서리에 돌기가 남지 않음).
   */
  private wallMask(x: number, y: number, axis: 'x' | 'y' | 'none') {
    const dirs = [
      [1, 0, NEIGHBOR.px],
      [-1, 0, NEIGHBOR.nx],
      [0, 1, NEIGHBOR.py],
      [0, -1, NEIGHBOR.ny],
    ] as const;
    // 난간(방향 없음): 옆 칸에 벽·난간·문·창문이 있는 쪽으로만 팔을 뻗는다. 혼자면 기둥만 선다.
    if (axis === 'none') {
      let rail = 0;
      for (const [dx, dy, bit] of dirs) if (this.placedWallAt(x + dx, y + dy)) rail |= bit;
      return rail;
    }
    const own = wallAxisMask(axis);
    let mask = 0;
    let crossed = false;
    for (const [dx, dy, bit] of dirs) {
      if (own & bit) continue;
      const n = this.placedWallAt(x + dx, y + dy);
      const art = n ? blockArt(n.id) : null;
      if ((art?.kind === 'pwall' || art?.kind === 'door' || art?.kind === 'window') && art.axis === (dx ? 'x' : 'y')) {
        mask |= bit;
        crossed = true;
      }
    }
    for (const [dx, dy, bit] of dirs) {
      if (!(own & bit)) continue;
      if (this.placedWallAt(x + dx, y + dy) || !crossed) mask |= bit;
    }
    return mask;
  }

  /** 바닥에 납작하게 깔리는 것(바닥 타일, 깔개, 지나갈 수 있는 꽃)인지 */
  private isFlatLaid(id: BlockId) {
    if (isFloorTile(id) || isRug(id)) return true;
    const art = blockArt(id);
    return (art.kind === 'outdoor' || art.kind === 'tile') && !BLOCKS[id].solid;
  }

  /**
   * 칸 (x, y)의 높이 z에 놓인(놓일) 것을 그릴 깊이. lift·on은 world.supportOf 값이다.
   * 바닥 타일은 타일 층 안 차례, 바닥에 깔린 깔개·꽃은 바닥 바로 위, 받치는 가구(상자가 아닌 것) 위의 소품은 받치는 것 바로 뒤,
   * 그 밖에는 차지한 칸 중 가장 앞 칸 깊이에 같은 칸 쌓은 높이만큼 더한다.
   * 언덕 맵: 땅에 바로 깔린 납작한 것은 그 칸에 절벽 그림(hillLayer.ts)이 서 있으면 그 그림 바로 위다.
   */
  private depthFor(id: BlockId, x: number, y: number, z: number, lift: number, on: { x: number; y: number; z: number } | null): number {
    const ground = this.world.groundLift(x, y);
    if (this.isFlatLaid(id) && (isFloorTile(id) || lift === ground)) {
      // 여러 칸 깔개는 바닥에 두고 절벽 그림이 선 칸만 조각으로 한 번 더 그린다(syncRug).
      const area = footprintOf(id, x, y);
      if (ground && area.a * area.b === 1 && this.hills.isCover(x, y)) return depthOf(x, y) + COVER_TILE_DEPTH + z * 0.001;
      return isFloorTile(id) ? DEPTH_FLOOR_TILE + viewOrder(x, y) * 0.00001 : DEPTH_DECAL + z * SUPPORT_DEPTH;
    }
    const under = on ? this.world.blockAtLevel(on.x, on.y, on.z) : undefined;
    if (on && under && (on.x !== x || on.y !== y || !isCube(under))) {
      const support = this.world.supportOf(on.x, on.y, on.z, isFlat(under) || isRug(under));
      const base = this.depthFor(under, on.x, on.y, on.z, support.lift, support.on);
      if (base >= (this.world.map.hill ? depthOf(on.x, on.y) : 100)) return base + SUPPORT_DEPTH + viewOrder(x, y) * 0.00002 + z * 0.000001;
    }
    const { x0, y0, a, b } = footprintOf(id, x, y);
    return areaDepth(x0, y0, a, b) + z * STACK_DEPTH;
  }

  /**
   * 블록 그림을 칸 (x, y)의 높이 z에 맞춘다. 높이는 아래 것들의 윗면 높이 합이고(상자 18, 탁자 18, 방석 5 등, world.supportOf),
   * 큰 가구가 덮은 칸의 소품은 그 가구 윗면 높이에 선다. 같은 칸 안에서는 위층을 나중에 그린다.
   */
  private dressBlock(image: Phaser.GameObjects.Image, id: BlockId, x: number, y: number, z = 0) {
    const art = blockArt(id);
    // 화면 회전으로 돌리거나 뒤집은 그림(평면 깔개 180도, 바닥 타일)을 다른 블록에 다시 쓸 때(미리보기) 되돌린다.
    if (image.angle) image.setAngle(0);
    if (image.flipX) image.setFlipX(false);
    if (art.kind === 'paper' || art.kind === 'hang') {
      const cell = wallCellAt(this.mapId, x, y);
      if (!cell && art.kind === 'paper') return this.dressPaperedWall(image, id, x, y, z);
      if (!cell) return this.dressWallHang(image, id, x, y, z);
      ensureWallDecorTexture(this);
      const low = art.kind === 'hang' ? backWallHang(this.mapId, id, cell) : null;
      placeWallDecor(image, id, cell, low === null || art.kind !== 'hang' ? 0 : low - art.hang);
      // 벽지는 늘 맨 뒤, 벽걸이는 나중에 건 것(z 큰 것)이 앞이고 z가 같으면 벽을 따라 뒤 칸이 앞이다(room-rules.md 13.1). 화면 회전이면 보기 기준으로 잰다.
      const along = wallAlong(cell);
      return keepDepth(image, art.kind === 'paper' ? DEPTH_WALLPAPER : DEPTH_WALL_HANG + z * 0.0005 + along * 0.000002);
    }
    if (art.kind === 'curtain') return this.dressCurtain(image, id, x, y, z);
    // 천장에 매단 것은 쌓인 높이와 상관없이 천장에 붙는다(그림에 줄까지 들어 있음). 깊이는 그 칸에 선 캐릭터 바로 앞이다.
    const ceil = isCeil(id);
    const { lift, on } = ceil ? { lift: 0, on: null } : this.world.supportOf(x, y, z, isFlat(id) || isRug(id));
    const area = footprintOf(id, x, y);
    const depth = ceil ? areaDepth(area.x0, area.y0, area.a, area.b) + 1.5 : this.depthFor(id, x, y, z, lift, on);
    if (art.kind === 'door' || art.kind === 'window') return this.dressOpening(image, id, x, y, z, lift, depth);
    if (art.kind === 'room' || art.kind === 'outdoor' || art.kind === 'pwall' || art.kind === 'ftile') {
      ensureRoomTextures(this);
      let key: string;
      let frameName: string;
      let frame: readonly number[];
      let c = tileCenter(x, y);
      /** 눈 판 그림을 쓰는 곳: 크리스마스의 시작마을과 높낮이가 있는 맵 가운데 지금 눈이 쌓인 맵 */
      const snowy = SNOW_MAPS.has(this.mapId) && (this.mapId === DEFAULT_MAP || this.world.map.hill !== null);
      // 화면 회전: 방향 있는 장식품은 지금 화면에서 보이는 방향 그림을 쓴다(facing.ts). 평면 깔개 반대 방향은 그림을 180도 돌린다. 차지한 칸은 놓은 id 그대로다.
      let angle = 0;
      let flip = false;
      if (art.kind === 'room') {
        const shown = shownBlock(id);
        const look = blockArt(shown.id);
        const shownArt = look.kind === 'room' ? look : art;
        key = shownArt.sheet;
        frameName = shown.id;
        frame = shownArt.frame;
        // 시작마을 B2 소품: 겨울 시작마을에서는 눈 판 프레임(src/townDecor.ts, 처음 쓸 때 프레임을 닮).
        const snow = snowy ? TOWN_SNOW_FRAMES[shown.id] : undefined;
        if (snow) {
          frameName = `${shown.id}-snow`;
          frame = snow;
          addFrameOnce(this.textures.get(key), frameName, frame);
        }
        if (shown.turned) angle = 180;
        const { x0, y0, a, b } = footprintOf(id, x, y);
        c = gridToWorld(x0 + a / 2, y0 + b / 2);
      } else if (art.kind === 'outdoor') {
        key = 'room/outdoor-decor';
        frameName = `${id}:${outdoorVariant(id, x, y)}`;
        frame = outdoorFrame(id, x, y);
        // 크리스마스 시작마을 가로등: 리본·솔가지를 합친 같은 크기·같은 발끝 그림으로 바꿔 낀다(그림 수는 그대로).
        if (XMAS && id === 'street_lamp' && this.mapId === DEFAULT_MAP) {
          key = this.spriteTexture('xmas/street-lamp-xmas');
          frameName = '__BASE';
        }
      } else if (art.kind === 'pwall') {
        // 이음 비트는 월드 기준이라 화면 기준으로 돌린다(그림 단면이 가운데 대칭이라 비트만 돌리면 된다).
        const mask = viewMask(this.wallMask(x, y, art.axis));
        key = wallSheet(art.style);
        frameName = `${art.style}:${mask}`;
        frame = wallFrame(art.style, mask);
      } else {
        key = tileSheet(id);
        frameName = id;
        frame = art.frame;
        // 시작마을 들판 바닥 타일은 칸 자리로 무늬·잔디 밝기를 고른다(겨울 시작마을은 서리 잔디, src/fieldTiles.ts).
        const field = fieldTileFrame(id, x, y, snowy);
        if (field) {
          frameName = field.name;
          frame = field.frame;
        }
        // 바닥 타일 무늬는 90·270도에서 x·y 결이 바뀐다: 좌우로 뒤집어 결 방향을 맞춘다(제가 정한 것, 대칭 무늬는 같아 보임).
        flip = viewTurn() % 2 === 1;
        // 공원 바닥 타일은 보기 칸의 화면 자리로 무늬 조각을 고른다(이웃 칸·시작마을 바닥과 이어짐). 무늬가 화면 축이라 뒤집지 않는다(src/parkTiles.ts).
        const vc = viewCell(x, y);
        const park = parkTileFrame(id, vc.x, vc.y, snowy);
        if (park) {
          frameName = park.name;
          frame = park.frame;
          flip = false;
        }
        // 시작마을 B2 바닥 타일도 같다. 경계석 길은 그 월드 변이 보이는 화면 변의 그림이다(src/townTiles.ts, 처음 쓸 때 프레임을 닮).
        const town = townTileFrame(id, vc.x, vc.y, snowy);
        if (town) {
          frameName = town.name;
          frame = town.frame;
          flip = false;
          addFrameOnce(this.textures.get(key), frameName, frame);
        }
      }
      const [, , w, h, ax, ay] = frame;
      return keepDepth(image.setTexture(key, frameName).setOrigin(ax / w, ay / h).setPosition(c.x, c.y - lift).setAngle(angle).setFlipX(flip), depth);
    }
    if (art.kind === 'cube') {
      const c = tileCenter(x, y);
      return keepDepth(image.setTexture(`block-${id}`).setOrigin(CUBE_ORIGIN_X, CUBE_ORIGIN_Y).setPosition(c.x, c.y - lift), depth);
    }
    if (art.kind === 'furniture') {
      this.furnitureTexture();
      // 화면 회전: 지금 화면에서 보이는 방향 그림(facing.ts). 평면 깔개 반대 방향은 그림을 180도 돌린다.
      const shown = shownBlock(id);
      const look = blockArt(shown.id);
      const drawn = look.kind === 'furniture' ? look : art;
      const [, , w, h, ax, ay] = drawn.frame;
      // 그림의 바닥 가운데를 차지하는 칸들의 가운데에 맞추고, 가장 앞 칸의 깊이로 그린다.
      const { x0, y0, a, b } = footprintOf(id, x, y);
      const c = gridToWorld(x0 + a / 2, y0 + b / 2);
      // 카펫, 담요처럼 지나갈 수 있는 가구는 바닥에 깔려 캐릭터가 위로 지나간다(depthFor).
      return keepDepth(
        image
          .setTexture(drawn.sheet ?? 'furniture', drawn === look ? shown.id : id)
          .setOrigin(ax / w, ay / h)
          .setPosition(c.x, c.y - lift)
          .setAngle(shown.turned ? 180 : 0),
        depth,
      );
    }
    if (art.kind === 'sprite') {
      this.spriteTexture(art.sprite);
      const source = sprite(art.sprite);
      const foot = groundPoint(art.sprite);
      const c = tileCenter(x, y);
      // 같은 그림을 맵 소품(showBuilding)으로도 쓰면 세로 조각 프레임이 생겨 Phaser가 첫 조각을 기본 프레임으로 삼는다.
      // 블록은 늘 그림 전체(__BASE)를 쓴다(2026-11-16, 가로등이 기둥만 보이던 것).
      return keepDepth(
        image
          .setTexture(art.sprite, '__BASE')
          .setOrigin(foot.x / source.width, foot.y / source.height)
          .setPosition(c.x, c.y - lift),
        depth,
      );
    }
    if (art.kind !== 'tile') return image;
    const corner = gridToWorld(x, y);
    return keepDepth(
      image
        .setTexture('tiles', blockTile(art.tiles, x, y))
        .setOrigin(0.5, 0)
        .setPosition(corner.x, corner.y - this.world.map.floorTop - DECOR_LIFT - lift),
      depth,
    );
  }

  private removeBlockAt(x: number, y: number, z: number) {
    const id = this.world.blockAtLevel(x, y, z);
    // 큰 가구가 빠지면 덮은 칸의 소품이 바닥으로 내려온다. 빼기 전에 덮은 칸을 알아 둔다.
    const covered = this.world.coveredBy(x, y, z);
    this.world.remove(x, y, z);
    if (z === 0 && id && isFloorTile(id)) this.floorTileChanged(x, y);
    const key = `${x},${y},${z}`;
    const image = this.blockImages.get(key);
    if (image) {
      this.covers.remove(image);
      this.blockChunks.remove(image, x, y);
      image.destroy();
    }
    this.blockImages.delete(key);
    if (image && this.world.map.hill) this.hills.layRug(key, image, []);
    const extra = this.blockExtras.get(key);
    if (extra) {
      this.blockChunks.remove(extra, x, y);
      extra.destroy();
      this.blockExtras.delete(key);
    }
    this.glows.removeBlock(x, y, z);
    this.xmasDecor.syncBlocks((bx, by) => this.world.isOccupied(bx, by));
    if (this.borders.size) {
      this.syncBorder(x, y);
      for (const cell of covered) this.syncBorder(cell.x, cell.y);
    }
    if (!id) return;
    if (isDoor(id)) this.doors.delete(`${x},${y}`);
    this.windows.delete(key);
    this.checkSeats();
    for (const t of covered) {
      for (let k = 0; k < this.world.heightAt(t.x, t.y); k++) {
        const placed = this.world.blockAtLevel(t.x, t.y, k);
        const other = this.blockImages.get(`${t.x},${t.y},${k}`);
        if (placed && other) this.dressBlock(other, placed, t.x, t.y, k);
      }
    }
    if (isWallLike(id)) this.redressAround(x, y, z, id);
  }

  currentPose() {
    return this.seated?.kind ?? null;
  }

  /** 내 펫과 기분, 지어 준 이름(이동 알림·접속 명단, 2026-11-28·2026-11-30 ③). 잃었거나 고르지 않았으면 null, 이름을 짓지 않았으면 name null */
  currentPet(): { kind: PetKind; mood: SentMood; name: string | null } | null {
    const kind = this.petCare?.kind;
    return kind ? { kind, mood: this.petCare!.sentMood(), name: this.petCare!.state?.name ?? null } : null;
  }

  /** 지금 탄 탈것(이동 알림·접속 명단, 2026-12-26). 타지 않았으면 null */
  currentRide(): RideNote | null {
    return this.transit.now;
  }

  /** 강변에서 자전거를 탔거나 연을 날리는지(이동 알림·접속 명단) */
  currentPlay() {
    return this.riverPlay.act;
  }

  onRiver(note: RiverNote) {
    this.riverPlay.onNote(note);
  }

  /** 데리고 다니는 사람(이동 알림·접속 명단, 2026-12-26). 없으면 null */
  currentMate(): MateNote | null {
    return this.trip?.mate ?? this.myMate.note;
  }

  currentTile() {
    return this.me.tile;
  }

  currentHp() {
    return this.me.hp;
  }

  currentMaxHp() {
    return this.me.maxHp;
  }

  currentWork() {
    return this.workSpot ?? this.fishing.castTile;
  }

  currentTorch() {
    return this.torchState;
  }

  currentArm() {
    return this.armState;
  }

  /**
   * 횃불(2026-11-24 사용자 "횃불도 추가해서 밤 같은 경우 자기 반경 어느정도 범위로 아침처럼 밝게", 고른 것 "9번 칸을 골랐을 때만 켜짐",
   * "전쟁터에서는 안 켜짐"): 고른 칸이 횃불이면 들고(쓰러지면 끔), 들거나 내리면 같은 맵에 알린다(TORCH_ANNOUNCE_MS 묶음).
   * 화면 안 횃불(나와 가까운 MAX_OTHER_TORCHES명)의 밤 덮개 구멍(Daylight.setHoles)과 따뜻한 빛(TorchLight)을 맞춘다.
   */
  private updateTorches(time: number) {
    if (!this.me) return;
    const lit = this.inventory.torchSelected && MAPS[this.mapId].dark !== true && !this.down;
    this.me.setTorch(lit);
    if (lit !== this.torchState) {
      this.torchState = lit;
      this.queueTorchAnnounce();
    }
    const view = this.cameras.main.worldView;
    const spotOf = (key: string, avatar: Avatar): TorchSpot => ({
      key,
      footX: avatar.focus.x,
      footY: avatar.focus.y,
      flameX: avatar.flame.x,
      flameY: avatar.flame.y,
      depth: avatar.sprite.depth + 0.5,
    });
    const spots: TorchSpot[] = [];
    let mine: Point | null = null;
    if (this.me.torchLit) {
      mine = this.me.focus;
      spots.push(spotOf(this.session.profile.id, this.me));
    }
    const me = this.me.anchor;
    const near: { id: string; avatar: Avatar; d: number }[] = [];
    for (const [id, avatar] of this.others) {
      if (!avatar.torchLit) continue;
      const { x, y } = avatar.anchor;
      if (x < view.x - TORCH_VIEW_MARGIN || x > view.right + TORCH_VIEW_MARGIN || y < view.y - TORCH_VIEW_MARGIN || y > view.bottom + TORCH_VIEW_MARGIN) continue;
      near.push({ id, avatar, d: (x - me.x) ** 2 + (y - me.y) ** 2 });
    }
    if (near.length > MAX_OTHER_TORCHES) near.sort((a, b) => a.d - b.d);
    const feet: Point[] = [];
    for (const { id, avatar } of near.slice(0, MAX_OTHER_TORCHES)) {
      spots.push(spotOf(id, avatar));
      feet.push(avatar.focus);
    }
    this.torchLight.update(spots, this.glows.glow, time);
    this.daylight.setHoles(view, mine, feet, time, this.glows.holes, this.glows.holesVersion);
  }

  /**
   * 횃불을 들거나 내린 것과 고른 무기·단계(trackArm)를 알린다. 칸을 빠르게 넘겨도 TORCH_ANNOUNCE_MS 안의 마지막 상태 하나만 보내고,
   * 둘을 함께 바꾸면 한 번에 실린다.
   */
  private queueTorchAnnounce() {
    if (this.torchTimer) return;
    this.torchTimer = window.setTimeout(() => {
      this.torchTimer = 0;
      const pet = this.petKey();
      if ((this.torchState === this.torchSent && sameArm(this.armState, this.armSent) && pet === this.petSent) || !this.me) return;
      this.torchSent = this.torchState;
      this.armSent = this.armState;
      this.petSent = pet;
      const { x, y } = this.me.tile;
      this.session.sendMove(x, y, 0);
    }, TORCH_ANNOUNCE_MS);
  }

  /** 모험 맵에서 판이 있으면 판 레벨(글자), 아니면 null(다른 사람 이름표와 정보 칸에 쓴다) */
  currentRun(): string | null {
    const view = this.adventure.view;
    return isAdventure(this.mapId) && view?.inRun ? view.level : null;
  }

  currentLevel() {
    return this.level;
  }

  onMove({ id, nickname, x, y, ms, hp, maxHp, level, motion, skin, look, work, run, torch, arm, pose, title, rich, pet, petMood, petName, ride, mate, play }: PlayerMove, live = true) {
    // 갈림길의 작은 맵은 혼자 하는 곳이다: 같은 맵에 있는 사람을 그리지 않는다.
    if (isRunMap(this.mapId)) return;
    let avatar = this.others.get(id);
    // 내가 데리고 다니던 사람이 돌아와 움직였다: 헤어진다.
    if (live && avatar && this.myMate.note?.id === id && (avatar.tile.x !== x || avatar.tile.y !== y)) this.myMate.stop(true);
    // 꾸밈 버전이 바뀐 때만 그림을 다시 고른다(받는 동안은 기본 캐릭터).
    if (avatar) this.syncOtherLook(id, avatar, skin, look);
    this.doorsDirty = true;
    // 남이 든 횃불: 전쟁터에서는 켜지 않는다(사용자 "전쟁터에서는 안 켜짐").
    avatar?.setTorch(torch && MAPS[this.mapId].dark !== true);
    // 남이 고른 무기(2026-11-28 무기 금빛): 공격하지 않아도 손에 든다. 일하는 동안은 들지 않는다.
    avatar?.hold(arm && !work ? arm.kind : null, arm?.level ?? 0);
    // 남의 펫과 기분 얼굴(2026-11-28): 바뀐 때만 그림이 바뀐다. 힘없음이면 느린 걸음.
    avatar?.setPet(pet, petMood, petMood === 'weak');
    if (avatar) avatar.petName = pet ? petName : null;
    // 모험 맵 이름표의 판 레벨: 바뀌었을 때만 고친다.
    const runChanged = (this.otherRuns.get(id) ?? null) !== run;
    this.otherRuns.set(id, run);
    if (!avatar) {
      const shownLook = lookCache.pick(id, skin, look);
      this.otherLooks.set(id, { skin, ver: look });
      avatar = new Avatar(this, id, { x, y }, hp, shownLook.key, maxHp, shownLook.look);
      if (this.mapId === 'campfire') avatar.setNight(CAMP_NIGHT_TINT);
      avatar.setMoonlight(this.daylight.moonlit);
      avatar.floorLift = this.floorLiftAt;
      avatar.walkLift = this.walkLiftAt;
      avatar.isLedge = this.isLedgeAt;
      avatar.canStand = this.petWalkable;
      avatar.setTorch(torch && MAPS[this.mapId].dark !== true);
      avatar.hold(arm && !work ? arm.kind : null, arm?.level ?? 0);
      this.others.set(id, avatar);
      if (pose) {
        this.otherPoses.set(id, pose);
        this.applyPose(avatar, pose);
      }
      avatar.setPet(pet, petMood, petMood === 'weak');
      avatar.petName = pet ? petName : null;
      const shown = avatar;
      shown.sounds = (key) => sound.play(key, { at: shown.tile, who: id });
      // 남이 이 맵에 나타남(×0.5, 3초에 한 번, 내가 막 들어온 때는 빼고)
      if (performance.now() > this.quietArrivalsUntil) sound.play('portal', { at: { x, y }, who: id });
      this.tags.add(id, nickname);
      this.tags.setTitle(id, title, rich);
      this.tags.setHp(id, hp, maxHp);
      this.showLevel(id, level);
      this.showRemoteWork(id, avatar, work);
      if (this.outs.has(id)) this.hideOriginal(id, true);
      this.syncMate(id, avatar, mate, live);
      this.syncRide(id, avatar, ride, live);
      this.riverPlay.sync(id, play);
      return;
    }
    this.syncMate(id, avatar, mate, live);
    this.syncRide(id, avatar, ride, live);
    this.riverPlay.sync(id, play);
    if (avatar.maxHp !== maxHp) {
      avatar.maxHp = maxHp;
      this.tags.setHp(id, avatar.hp, maxHp);
    }
    // 닉네임 변경권으로 이름을 바꿨으면 이름표도 바꾼다. 칭호도 같다(바뀐 때만 DOM을 고침).
    this.tags.setName(id, nickname);
    this.tags.setTitle(id, title, rich);
    if (runChanged && isAdventure(this.mapId)) this.showLevel(id, level);
    this.showRemoteWork(id, avatar, work);
    // 가구에 앉았거나 누웠다: 그 가구 칸으로 옮겨 그 자세로 그린다. 일어났으면 자세를 풀고 선 칸으로 옮긴다.
    if (pose) {
      avatar.teleport({ x, y });
      if (this.otherPoses.get(id) !== pose) sound.play('sit', { at: { x, y }, who: id });
      this.otherPoses.set(id, pose);
      this.applyPose(avatar, pose);
      return;
    }
    if (this.otherPoses.delete(id)) {
      avatar.setPosture(null);
      avatar.teleport({ x, y });
      return;
    }
    const { tile } = avatar;
    const reachable = inReach(tile, { x, y }, JUMP_TILES + 1);
    if (motion === 'jump' && reachable) {
      avatar.jumpTo({ x, y }, ms);
      sound.play('jump', { at: { x, y }, who: id });
      return;
    }
    if (tile.x === x && tile.y === y) return;
    // 솟는 바람을 탔다: 벽을 뚫고 걷지 않고 떠 간다. 떠난 자리를 모를 만큼 멀면 바로 옮긴다.
    if (motion === 'glide' && inReach(tile, { x, y }, GLIDE_TILES)) {
      avatar.glideTo({ x, y }, ms);
      sound.play('trip_lift', { at: { x: tile.x, y: tile.y }, who: id });
      return;
    }
    if (!reachable) avatar.teleport({ x, y });
    else {
      if (motion === 'run') avatar.runTo({ x, y }, ms);
      else avatar.stepTo({ x, y }, ms);
      if (!avatar.cycling) this.footstep(id, { x, y }, false);
    }
  }

  onShot({ id, weapon, level, fromX, fromY, toX, toY }: PlayerShot) {
    const avatar = this.others.get(id);
    if (!avatar) return;
    // 쏜 자루의 단계로 그린다(+20부터 금빛, +30이면 금빛 칼자국·총구 터짐·총알, weapon-glow.md 13-2).
    avatar.setWeapon(weapon, level);
    const { melee, auto, range } = WEAPONS[weapon];
    const key = weaponSfx(weapon);
    const by = () => ({ at: avatar.tile, who: id });
    if (melee) {
      sound.play(key, by());
      this.slash(id, avatar, weapon, { x: fromX, y: fromY }, { x: toX, y: toY }, REMOTE_AIM_MS);
      return;
    }

    const from = gridToWorld(fromX, fromY);
    const to = gridToWorld(toX, toY);
    avatar.aim(Math.atan2(to.y - from.y, to.x - from.x), REMOTE_AIM_MS);

    const look = avatar.bulletLook;
    const pellets = this.economy.weapon(weapon)?.pellets ?? 1;
    if (pellets > 1) {
      sound.play(key, by());
      avatar.muzzleFlash();
      for (const p of this.fan(weapon, pellets, fromX, fromY, toX, toY)) this.bullets.fire(id, fromX, fromY, p.x, p.y, range, undefined, undefined, look);
      return;
    }
    const cooldown = this.economy.cooldownOf(weapon);
    for (let i = 0; i < (auto ? BURST : 1); i++) {
      this.time.delayedCall(i * cooldown, () => {
        if (this.others.get(id) !== avatar) return;
        // 3발 묶음은 받은 쪽이 한 발마다 낸다
        sound.play(key, by());
        avatar.muzzleFlash();
        const shot = this.scatter(weapon, fromX, fromY, toX, toY);
        this.bullets.fire(id, fromX, fromY, shot.x, shot.y, range, undefined, undefined, look);
      });
    }
  }

  onHp(id: string, hp: number, max: number | null) {
    const mine = id === this.session.profile.id;
    const avatar = mine ? this.me : this.others.get(id);
    if (!avatar) return;
    if (hp < avatar.hp) {
      this.tags.float(id, `-${avatar.hp - hp}`, 'damage');
      // 내가 맞음. 남이 맞는 소리는 총알·칼이 닿을 때(playHit) 낸다. 남이 쓰러지는 것은 체력 0이 보일 때.
      if (mine) sound.play('hit_me');
      else if (hp <= 0) sound.play('down', { at: avatar.tile, who: id });
    }
    if (max !== null) avatar.maxHp = max;
    if (mine) {
      this.setMyHp(hp);
      return;
    }
    avatar.setHp(hp);
    if (hp <= 0) this.otherRides.drop(id);
    this.tags.setHp(id, hp, avatar.maxHp);
  }

  /** 다른 사람의 작업 동작을 알림에 맞춘다: 일하는 칸이 생기면 동작을 시작하고, 없어지면 멈춘다. */
  private showRemoteWork(id: string, avatar: Avatar, work: Tile | null) {
    // 자원 칸이 아닌 물 칸이면 직접 하는 낚시다: 낚싯대와 찌만 그린다(game/fishing.ts).
    const at = work;
    const cast = at && !this.world.map.spots.some((spot) => spot.x === at.x && spot.y === at.y) ? at : null;
    this.fishing.showOther(id, avatar, cast);
    if (cast) work = null;
    const current = this.workFx.spotOf(id);
    if (work && current && work.x === current.x && work.y === current.y) return;
    this.workFx.stop(id);
    if (!work) return;
    avatar.face(Math.sign(work.x - avatar.tile.x), Math.sign(work.y - avatar.tile.y));
    this.startWorkFx(id, avatar, work);
  }

  /** 다른 사람이 보낸 기본 캐릭터 번호·꾸밈 버전이 바뀌었으면 그림을 다시 고른다(2026-12-06 캐릭터 꾸미기 3단계). */
  private syncOtherLook(id: string, avatar: Avatar, skin: number | null, ver: number | null) {
    const last = this.otherLooks.get(id);
    if (last && last.skin === skin && last.ver === ver) return;
    this.otherLooks.set(id, { skin, ver });
    const { key, look } = lookCache.pick(id, skin, ver);
    avatar.setLook(key, look);
  }

  /** 꾸밈을 받았다(LookCache): 그 사람이 이 맵에 있거나 부재 중 친구로 앉아 있으면 그림만 바꾼다. */
  private refreshLook(id: string) {
    const avatar = this.others.get(id);
    const want = this.otherLooks.get(id);
    if (avatar && want) {
      const { key, look } = lookCache.pick(id, want.skin, want.ver);
      avatar.setLook(key, look);
    }
    this.away?.refreshLook(id);
    for (const { note, avatar: shown } of this.mates.all.values()) {
      if (note.id !== id) continue;
      const { key, look } = lookCache.pick(id, note.skin, note.look);
      shown.setLook(key, look);
    }
  }

  /** 이 맵에 얹은 것(net/extras.ts)을 그만두게 하는 신호. 맵을 떠나면 울린다. */
  private extras: AbortController | null = null;
  /** 얹은 것이 화면을 다 덮었는지. 그동안 게임은 키를 받지 않고 그리기를 쉰다. */
  extrasOn = false;
  private extrasButton: HTMLElement | null = null;

  /** 얹은 것이 끝났거나 열지 못했을 때 다시 여는 단추를 둔다. 글이 없으면 치운다. */
  private offerExtras(label?: string) {
    this.extrasButton?.remove();
    this.extrasButton = label ? extrasButton(document.getElementById('hud')!, label, () => void this.layExtras(this.mapId)) : null;
  }

  /** 맵에 따로 얹을 것이 있으면 받아서 얹는다. 없으면(거의 늘) 아무 일도 없다. */
  private async layExtras(map: MapId) {
    const gone = (this.extras = new AbortController());
    const opened = await openExtras(this.session.profile.id, map, () => gone.abort(), gone.signal);
    if (!opened) return;
    const { laid, label } = opened;
    /** 아직 이 맵이면 */
    const again = () => {
      if (this.extras === gone && !this.traveling) this.offerExtras(label);
    };
    if (!laid || gone.signal.aborted) {
      laid?.stop();
      return again();
    }
    const cover = (on: boolean) => {
      this.extrasOn = on;
      this.keys.releaseDirections();
      sound.hush(on);
      document.getElementById('hud')!.inert = on;
      if (on) this.game.loop.sleep();
      else this.game.loop.wake();
    };
    cover(true);
    this.offerExtras();
    gone.signal.addEventListener(
      'abort',
      () => {
        cover(false);
        laid.stop();
        again();
      },
      { once: true },
    );
  }

  /** 꾸미기 창이 열려 있는지(2026-12-06 캐릭터 꾸미기 3단계) */
  private lookOpen = false;

  /**
   * 캐릭터 꾸미기 창(2026-12-06 캐릭터 꾸미기 3단계): 성형외과 의사에게 말을 걸면 연다(같은 날 정보창 [캐릭터]·C 키를 뺌). I 창은 닫고 연다. 다른 창·이동 중·쓰러짐·모험 전투 중에는 열지 않는다.
   * 창이 열린 동안 게임 루프를 재운다(모험 전투 창과 같은 방식). 저장하면 내 그림·모험 전투 그림을 바꾸고 이동 알림에 새 버전을 싣는다.
   */
  private openLook() {
    if (this.lookOpen) return;
    if (this.hud.isOpen) this.hud.close();
    const root = document.getElementById('hud');
    if (!root || !this.canAct) return;
    const { id, skin } = this.session.profile;
    const start = lookCache.known(id)?.look ?? presetLook(presetIndex(presetKey(id, skin)), lookBody());
    this.lookOpen = true;
    this.keys.releaseDirections();
    this.game.loop.sleep();
    const doctor = this.workNpc;
    openLookEditor(root, {
      look: start,
      // [이야기](3단계): 성형외과 의사가 연 창에서만
      talk: doctor ? () => this.talkFromWork() : undefined,
      save: (text) => saveLook(text),
      saved: (ver, text, look) => {
        lookCache.put({ id, ver, look: text });
        this.showMyLook(`${id}@${ver}`, look);
        this.session.setLookVer(ver);
      },
      closed: () => {
        this.lookOpen = false;
        this.game.loop.wake();
        this.keys.releaseDirections();
      },
    });
  }

  /** 꾸미기 창에서 저장했다: 내 그림과 모험 전투 그림을 새 꾸밈으로 바꾼다. */
  showMyLook(key: string, look: Look) {
    setMyLook(look);
    this.me.setLook(key, look);
  }

  /**
   * 접속 명단으로 아직 안 보이는 사람을 그린다. 이미 보이는 사람은 이동 알림이 더 새로우므로 그대로 두고,
   * 서 있는 채 칭호만 바꾼 것은 명단으로만 오므로 칭호만 맞춘다(2026-11-28).
   */
  onPresence(move: PlayerMove) {
    if (!this.others.has(move.id)) this.onMove(move, false);
    else {
      this.tags.setTitle(move.id, move.title, move.rich);
      const other = this.others.get(move.id);
      // 서 있는 채 꾸밈만 저장한 것도 명단으로 온다.
      if (other) this.syncOtherLook(move.id, other, move.skin, move.look);
      other?.setPet(move.pet, move.petMood, move.petMood === 'weak');
      if (other) other.petName = move.pet ? move.petName : null;
      if (other) this.syncMate(move.id, other, move.mate, false);
      // 탔다는 알림을 놓친 사람(여럿이 한꺼번에 들어온 때)은 명단으로 중간부터 본다. 내린 것은 이동 알림으로만 안다.
      if (other && move.ride) this.syncRide(move.id, other, move.ride, false);
    }
  }

  // ───────── 같이 다니기(2026-12-26, mates.ts·myMate.ts) ─────────

  private readonly mates = new Mates({
    tags: () => this.tags,
    now: () => this.time.now,
    make: (note, tile) => this.makeMate(note, tile),
    riding: (owner) => (owner === this.session.profile.id ? this.transit.locked : this.otherRides.size > 0 && this.otherRides.of(owner) !== undefined),
    seatBeside: (tile) => this.seatBeside(tile),
    sit: (avatar) => this.applyPose(avatar, 'sit'),
    raft: ({ x, y }) => this.world.raftAt(x, y),
    changed: () => this.refreshOuts(),
  });

  /** 누군가와 함께 다니는 사람(NPC id, 계정 id). 원래 자리에는 그리지 않는다. */
  private outs: ReadonlySet<string> = new Set();

  /**
   * 이 맵에 따라다니는 모습이 보이는 사람은 원래 자리에서 숨긴다(2026-12-26 사용자, 남의 화면에서 두 곳에 보이던 것).
   * 내가 데리고 다니는 사람은 따라다니는 모습이 안 보이는 맵에서도 숨긴다. 남이 데리고 다른 맵에 갔으면 원래 자리에 그대로 있다.
   */
  private refreshOuts() {
    const { note } = this.myMate;
    const next = new Set([...this.mates.all.values()].map((mate) => mate.note.id));
    if (note) next.add(note.id);
    const old = this.outs;
    if (old.size === next.size && [...next].every((id) => old.has(id))) return;
    this.outs = next;
    this.npcs.setOut(next);
    this.residents.out = next;
    this.away.setOut(next);
    for (const id of this.others.keys()) if (old.has(id) !== next.has(id)) this.hideOriginal(id, next.has(id));
  }

  /** 내가 데리고 다니는 사람(main.ts가 접속한 뒤 enter를 부른다) */
  readonly myMate = new MyMate({
    map: () => this.mapId,
    now: () => this.serverNow(),
    save: () => this.session.flush(),
    changed: () => {
      this.showMyMate();
      void this.eventRoom?.refresh();
      this.refreshOuts();
      this.session.tellState();
    },
    say: (line, gain) => {
      const tag = mateTag(this.session.profile.id);
      this.tags.say(tag, line, npcBubbleMs(line));
      if (gain > 0) this.tags.float(tag, `친밀도 +${gain}`, 'heal');
    },
    points: (npc) => this.affinity.pointsOf(npc),
    setPoints: (npc, points) => this.affinity.setPoints(npc, points),
    walked: (names) => {
      const text = `${names.slice(0, 3).join(', ')} 님과 함께 다녔습니다`;
      this.hud.toast(text);
      this.chat.system(text);
    },
    failed: () => void this.hud.toast('지금은 함께 다닐 수 없습니다'),
  });

  /** 데리고 다니는 사람이 보이지 않는 맵: 모험, 던전, 광산, 어두운 전쟁터. 나오면 다시 곁에 선다. */
  private get matesHere() {
    return !isAdventure(this.mapId) && !isDungeon(this.mapId) && this.mapId !== 'mine' && MAPS[this.mapId].dark !== true;
  }

  private syncMate(id: string, avatar: Avatar, note: MateNote | null, live: boolean) {
    if (!note && !this.mates.of(id)) return;
    // 내 모습도 동행으로 그린다. 실제 내 위치와 조작은 그대로 둔다.
    const shown = this.matesHere ? note : null;
    this.mates.sync(id, avatar, shown, live);
  }

  private showMyMate() {
    const { id } = this.session.profile;
    this.mates.drop(id);
    const note = this.currentMate();
    if (note && this.matesHere) this.mates.sync(id, this.me, note);
  }

  /** 누군가 데려간 사람이 같은 맵에 접속해 있으면 원래 모습을 숨긴다. */
  private hideOriginal(id: string, hidden: boolean) {
    const avatar = this.others.get(id);
    if (avatar?.setHidden(hidden)) this.tags.setHidden(id, hidden);
  }

  private makeMate(note: MateNote, tile: Tile): Avatar | null {
    let key: string;
    let look: Look | null = null;
    if (note.kind === 'player') ({ key, look } = lookCache.pick(note.id, note.skin, note.look));
    else {
      key = `npc-${note.id}`;
      const resident = residentSpec(note.id);
      if (resident) look = residentLook(resident, lookBody());
      else if (!lookTextures(this).adopt(key, () => npcBodySheet(note.id))) {
        // 그 NPC의 맵에 가 본 적이 없으면 원본 그림을 읽은 뒤에 세운다.
        void readyNpcBody(note.id).then((ok) => ok && this.mates.retry(note.id));
        return null;
      }
    }
    const avatar = new Avatar(this, `mate-${note.id}`, tile, undefined, key, undefined, look);
    if (note.id === this.escort?.id) avatar.sprite.setAlpha(Math.min(.85, .45 + (this.escort.clear ?? 55) / 200));
    if (this.mapId === 'campfire') avatar.setNight(CAMP_NIGHT_TINT);
    avatar.setMoonlight(this.daylight.moonlit);
    avatar.floorLift = this.floorLiftAt;
    avatar.walkLift = this.walkLiftAt;
    avatar.isLedge = this.isLedgeAt;
    avatar.canStand = this.petWalkable;
    return avatar;
  }

  /** 앉은 칸에 맞닿은 빈자리: 가로·세로 이웃이 먼저 */
  private seatBeside({ x, y }: Tile): Tile | null {
    for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
      const tile = { x: x + dx, y: y + dy };
      if (!this.world.inBounds(tile.x, tile.y)) continue;
      const prop = propSeatAt(this.mapId, tile.x, tile.y) && !this.world.isOccupied(tile.x, tile.y);
      if (!prop) {
        const use = this.usableAt(tile);
        if (use?.kind !== 'seat' || use.pose !== 'sit') continue;
      }
      if (tile.x === this.me.tile.x && tile.y === this.me.tile.y) continue;
      if (this.seatTakenAt(tile.x, tile.y) || this.residents.all.some((w) => w.tile.x === tile.x && w.tile.y === tile.y)) continue;
      return tile;
    }
    return null;
  }

  private togetherWith(npc: string, points: number | null) {
    if (!this.myMate.npcOk(npc, points) || !this.matesHere) return undefined;
    return () => void this.myMate.start('npc', npc);
  }

  /** 남이 데리고 다니는 사람을 누름: 사람은 이름 창, 이 맵의 NPC는 가까우면 대화창이고 멀면 그쪽으로 걸어간다. */
  private clickOtherMate(at: { x: number; y: number }) {
    // 평원에서는 남의 원정 동료도 눌러 말하지 않는다.
    if (this.mates.all.size === 0 || isPlainMap(this.mapId)) return false;
    const mate = this.mates.hitOther(this.session.profile.id, at.x, at.y);
    if (!mate) return false;
    const { note } = mate;
    if (note.kind === 'player') {
      if (this.inventory.selectedArm) return false;
      this.onPersonCard?.({ id: note.id, nickname: note.name, title: null, seenAt: null });
      return true;
    }
    const npc = this.npcs.all.find((each) => talkId(each.spec.id) === note.id && each.spec.name !== '');
    const resident = npc ? undefined : this.residents.ofId(note.id);
    if (!npc && !resident) return false;
    if (this.seated) this.standUp();
    this.clearRoute();
    const { tile } = mate.avatar;
    if (Math.max(Math.abs(tile.x - this.me.tile.x), Math.abs(tile.y - this.me.tile.y)) > MATE_TALK_TILES) this.walkTo(tile);
    else if (npc) {
      this.stopWork();
      this.openJobTalk(npc);
    } else if (resident) this.talkResident(resident);
    return true;
  }

  /** 따라오는 사람을 누름: NPC는 대화창, 사람은 이름과 [헤어지기]만 있는 작은 창 */
  private async openMate() {
    const { note } = this.myMate;
    if (note?.kind !== 'npc') return this.openMateCard();
    if (this.openingMate) return;
    this.openingMate = true;
    const line = await this.myMate.talkLine();
    this.openingMate = false;
    // 받는 사이에 헤어졌거나 평원으로 들어갔으면 열지 않는다.
    if (this.myMate.note !== note || !this.canAct || this.trip?.mate) return;
    if (line === null) this.openMateCard();
    else this.openTalkWith(note, [line], { part: () => this.myMate.stop(), closed: () => this.myMate.talked() });
  }

  private openingMate = false;

  /**
   * 같이 다니는 NPC와 대화창(2026-12-27 사용자 "같이 다니기 할때 누르면 캐릭터 대화창뜨도록 업무관련은 없어야된다"). 그 NPC의 맵이 아니어도 열린다.
   * 첫마디는 지금 맵 이야기나 여기서 하고 싶은 것(서버 mate_talk)이고, 업무 창·부탁·장면은 없다. [같이 다니기] 자리에 [헤어지기]가 있다.
   * 접속했을 때 먼저 말을 거는 사람(helloFirst)도 이 창이다. more: 헤어지기(part), 닫은 뒤 할 일, 같이 다니기를 둘지(together)
   */
  private openTalkWith({ id, name }: { id: string; name: string }, lines: readonly string[], more: { part?: () => void; closed?: () => void; together?: boolean; intro?: boolean }) {
    const root = document.getElementById('hud');
    if (!root || this.npcTalk || anyModalOpen()) return;
    this.stopWork();
    this.clearRoute();
    this.keys.releaseDirections();
    const discounts = () => void this.economy.refreshDiscountsAgain();
    const job = Object.values(NPCS).some((list) => list.some((spec) => talkId(spec.id) === id && spec.opens && !spec.sheet));
    let handle: NpcTalkHandle | null = null;
    const start = this.affinity.talk(id, (points, gain) => {
      if (handle?.isOpen) handle.setPoints(points, gain);
      discounts();
    });
    handle = openNpcTalk(root, {
      title: name,
      me: this.session.profile.nickname,
      points: start.before,
      lines,
      face: residentFace(this, id),
      portrait: npcPortrait(id),
      ...talkBackdrop(this.mapId),
      still: () => this.talkStill(),
      cover: (on) => this.cameras.main.setVisible(!on),
      fond: fondOf(id),
      gift: npcGift(this.affinity, this.economy, id, job ? 'job' : 'resident', discounts),
      ai: npcAiTalk(this.aiTalk, this.affinity, id, this.snowing(), discounts),
      intro: more.intro ? this.heartIntro(id) : undefined,
      part: more.part,
      together: more.together ? this.togetherWith(id, start.points) : undefined,
      closed: () => {
        this.npcTalk = null;
        more.closed?.();
      },
    });
    this.npcTalk = handle;
  }

  /**
   * 접속하면 가끔 아는 사람이 먼저 말을 건다(net/npcHello.ts). 새 소식 창 같은 것이 모두 닫히고 잠깐 가만히 서 있을 때 서버에 한 번 묻는다.
   * 원정과 모험 중이거나 누구와 다니는 중이면 묻지 않는다. HELLO_WAIT_MS 안에 한가해지지 않으면 그 접속에서는 그만둔다.
   * 그사이 이야기를 보았어도(told) 그만둔다: 장면을 닫자마자 다른 사람이 말을 걸지 않게.
   */
  private told = false;

  private async helloFirst() {
    await this.affinity.load().catch(() => undefined);
    const away = () => this.inAdventure || isRunMap(this.mapId) || isPlainMap(this.mapId) || this.trip !== null || this.myMate.note !== null;
    if (!this.affinity.metAnyone) return;
    const free = () => this.canAct && !this.npcTalk && !this.me.moving && !this.fishing.locked && !this.transit.locked && !document.hidden;
    const calm = async (ms: number, limit: number) => {
      for (let still = 0, all = 0; all < limit; all += HELLO_STEP_MS) {
        await new Promise((next) => window.setTimeout(next, HELLO_STEP_MS));
        still = free() ? still + HELLO_STEP_MS : 0;
        if (still >= ms) return true;
      }
      return false;
    };
    if (!(await calm(HELLO_CALM_MS, HELLO_WAIT_MS)) || away() || this.told) return;
    const map = this.mapId;
    const hello = await npcHello().catch(() => null);
    if (!hello) return;
    // 그림이 선 채로 열리게 먼저 읽는다(늦으면 기다리지 않는다).
    await Promise.race([npcPortrait(hello.npc)?.load, new Promise((late) => window.setTimeout(late, HELLO_ART_MS))]);
    if (!free() && !(await calm(HELLO_STEP_MS, HELLO_LATE_MS))) return;
    if (this.mapId !== map || away() || this.told) return;
    this.openTalkWith({ id: hello.npc, name: hello.name }, hello.lines, { together: !hello.visit });
  }

  private openMateCard() {
    const root = document.getElementById('hud');
    const { note } = this.myMate;
    if (!root || !note || anyModalOpen()) return;
    this.keys.releaseDirections();
    const modal = new Modal(root, 'mail-card', note.name).help('mate');
    modal.button('헤어지기', () => this.myMate.stop(), true);
  }

  onMateEnd(id: string) {
    if (this.myMate.note?.id === id) this.myMate.stop(true);
    for (const [owner, mate] of this.mates.all) if (mate.note.id === id) this.mates.drop(owner);
  }

  /** 남이 탄 탈것을 알림에 맞춘다(otherRides.ts) */
  private syncRide(id: string, avatar: Avatar, ride: RideNote | null, live: boolean) {
    if (!ride && !this.otherRides.size) return;
    if (avatar.isDown) return this.otherRides.drop(id);
    this.otherRides.sync(id, ride, live, () => this.ridersOf(id, avatar));
  }

  onRanch() {
    this.ranch?.changed();
  }

  onOrchard() {
    this.orchard?.changed();
  }

  onHarvest(id: string, rare: boolean) {
    this.workFx.finish(id, rare);
  }

  /** 같은 모험 필드 친구가 전투 중이면 이름표 위에 작은 칼(기획 11장, 시안 adventure-ui.md 5장) */
  onFight(id: string, on: boolean, run: string | null) {
    if (!this.others.has(id)) return;
    this.tags.setFighting(id, on);
    // 전투가 끝나면 바뀐 판 레벨이 같이 온다(이름표).
    if (!on && (this.otherRuns.get(id) ?? null) !== run) {
      this.otherRuns.set(id, run);
      if (isAdventure(this.mapId)) this.showLevel(id, 0n);
    }
  }

  onNotice(notice: Notice) {
    this.notices.show(notice);
    if (notice.kind === 'kill' && notice.killer === this.session.profile.nickname) sound.play('kill');
    this.chat.system(noticeText(notice));
    // 누가 쓰러지면 악업이 바뀌므로 현상범 명단을 다시 읽는다(작업장 몬스터에게 쓰러진 것은 악업이 그대로다).
    if (notice.kind === 'kill' && !notice.monster) void this.wanted.refresh();
    if (notice.kind === 'rename') this.tags.setName(notice.id, notice.to);
  }

  /** 현상범이 잡혔다. 내가 잡았거나 잡혔으면 골드와 자원을 서버와 같게 맞추고 알려 준다. */
  onBounty({ killer, victim, gold, items }: Bounty) {
    const me = this.session.profile.id;
    if (killer !== me && victim !== me) return;
    const count = items.reduce((sum, { count }) => sum + count, 0);
    const what = [gold > 0n ? goldText(gold) : '', count > 0 ? `자원 ${count.toLocaleString()}개` : '']
      .filter(Boolean)
      .join('와 ');
    if (killer === me) {
      sound.play('gold_big');
      for (const { item, count } of items) this.economy.add(item, count);
      this.economy.setGold(this.economy.gold + gold);
      this.hud.toast('현상금 획득!', what ? `${what}를 받았습니다` : '현상범 주머니가 텅 비어 있었습니다', true);
    } else {
      for (const { item, count } of items) this.economy.take(item, count);
      this.economy.setGold(this.economy.gold > gold ? this.economy.gold - gold : 0n);
      this.hud.toast('현상금을 빼앗겼습니다', what ? `${what}를 잃었습니다` : '다행히 빼앗길 것이 없었습니다');
    }
  }

  onDodge(id: string) {
    const avatar = id === this.session.profile.id ? null : this.others.get(id);
    if (id === this.session.profile.id || avatar) {
      this.tags.float(id, '회피!', 'dodge');
      sound.play('dodge', avatar ? { at: avatar.tile } : {});
    }
  }

  onLevel(id: string, level: bigint, exp: number) {
    if (id === this.session.profile.id) this.gainExp(level, exp);
    else if (this.others.has(id) && !isAdventure(this.mapId)) this.showLevel(id, level);
  }

  onRoster(ids: Set<string>) {
    this.monsters?.setRoster(ids);
    for (const [id, avatar] of this.others) {
      if (ids.has(id)) continue;
      sound.play('portal', { at: avatar.tile, who: id });
      this.workFx.stop(id);
      this.fishing.hideOther(id);
      this.otherRides.drop(id);
      this.riverPlay.sync(id, null);
      this.mates.drop(id);
      avatar.destroy();
      this.others.delete(id);
      this.otherLooks.delete(id);
      this.otherPoses.delete(id);
      this.tags.remove(id);
      this.doorsDirty = true;
    }
  }

  onChat(message: ChatMessage) {
    this.chat.show(message);
    if (message.id !== this.session.profile.id) sound.play('chat_get');
    // 말풍선은 같은 맵에 보이는 사람에게만 뜬다(다른 맵에서 온 전체 채팅은 기록에만 남음).
    this.tags.say(message.id, message.text);
  }

  onGroundLoaded(items: GroundItem[]) {
    this.drops.set(items);
  }

  onGroundAdded(item: GroundItem) {
    this.drops.add(item);
  }

  onGroundRemoved(id: number) {
    this.drops.remove(id);
  }

  onBlocksLoaded(blocks: PlacedBlock[]) {
    const wanted = new Set(blocks.map(({ x, y, z }) => `${x},${y},${z}`));
    for (const key of [...this.blockImages.keys()]) {
      if (wanted.has(key)) continue;
      const [x, y, z] = key.split(',').map(Number);
      this.removeBlockAt(x, y, z);
    }
    // 아래층부터 놓아야 위층이 받침 높이에 선다(큰 가구가 덮은 칸의 소품은 가구가 놓일 때 다시 입힌다).
    // 맵을 처음 불러오며 그리는 블록은 소리를 내지 않는다(sound-plan.md 3-4).
    this.loadingBlocks = true;
    for (const block of [...blocks].sort((a, b) => a.z - b.z)) this.onBlockPlaced(block);
    this.loadingBlocks = false;
    if (this.curbTilesDirty) {
      this.curbTilesDirty = false;
      for (let r = 0; r < 4; r++) this.syncFieldBare(r);
    }
    // 블록보다 먼저 온 접속 명단으로 앉혀 둔 사람의 높이를 가구에 다시 맞춘다.
    for (const [id, pose] of this.otherPoses) {
      const avatar = this.others.get(id);
      if (avatar) this.applyPose(avatar, pose);
    }
  }

  /** onBlocksLoaded가 블록을 한꺼번에 그리는 중 */
  private loadingBlocks = false;
  /** 내가 등·커튼을 바꾸는 중(소리는 toggleBlock이 냄) */
  private togglingMine = false;

  onBlockPlaced({ x, y, z, id }: PlacedBlock) {
    // 벽지·벽걸이는 뒤쪽 벽 칸(바닥 밖)에만, 다른 것은 바닥에만 그린다. 층 구조가 바뀌어 벽이나 바닥 밖이 된 칸의 옛 블록은 그리지 않는다.
    // 벽지는 뒤쪽 벽 칸이나 바닥의 놓는 벽 위에 있다.
    // 벽지·벽걸이는 뒤쪽 벽 칸이나 바닥의 놓는 벽(벽걸이는 높은 벽) 위에 있다.
    const onWall = !!wallCellAt(this.mapId, x, y);
    if (isWallDecor(id) ? !onWall && !this.world.isOpenGround(x, y) : !this.world.isOpenGround(x, y)) return;
    const placed = this.world.blockAtLevel(x, y, z);
    if (!placed) {
      this.spawnBlock({ x, y }, z, id);
      if (!this.loadingBlocks) sound.play('block_place', { at: { x, y } });
    }
    // 같은 자리의 id가 바뀌었다(다시 읽는 사이 누가 등을 켜고 끔).
    else if (placed !== id) this.onBlockChanged({ x, y, z, id });
  }

  /** 놓인 블록의 id가 바뀌었다(등 켜고 끄기, 커튼 여닫기). 그 그림만 바꿔 끼우고 빛을 다시 고른다. */
  onBlockChanged({ x, y, z, id }: PlacedBlock) {
    const placed = this.world.blockAtLevel(x, y, z);
    if (!placed || placed === id) return;
    if (!this.loadingBlocks && !this.togglingMine) sound.play(toggleSfx(id), { at: { x, y } });
    this.removeBlockAt(x, y, z);
    this.spawnBlock({ x, y }, z, id);
  }

  onBlockRemoved(x: number, y: number, z: number) {
    if (this.world.blockAtLevel(x, y, z)) sound.play('block_remove', { at: { x, y } });
    this.removeBlockAt(x, y, z);
  }

  onMonster(message: MonsterMessage) {
    this.monsters?.onMessage(message);
  }

  /** 던전에 들어왔다: 몬스터를 만들고, 호스트면 멈추지 않는 시계로 움직인다. */
  private startMonsters(id: DungeonId) {
    const kinds = this.monsterKinds.filter((kind) => kind.dungeon === id);
    const myId = this.session.profile.id;
    this.monsters = new MonsterField(
      this,
      kinds,
      {
        myId,
        players: () => this.monsterPlayers(myId),
        walkable: (x, y) => this.world.isWalkable(x, y),
        safe: (x, y) => inSafeZone(id, x, y),
        spawnTiles: spawnCandidates(id),
        send: (message) => this.session.sendMonster(message),
        onKillSeen: (kind, x, y, mine) => {
          const p = gridToWorld(x + 0.5, y + 0.5);
          // 내가 잡은 것은 내 LUK 배율을 붙인 값, 남이 잡은 것은 표의 값이다(남의 LUK는 모른다).
          this.floatGold(`+${goldText(mine ? this.economy.killGold(kind.gold) : kind.gold)}`, p.x, p.y);
        },
        onMyKill: (kind) => this.queueKillClaim(kind),
        onHitMe: (kind) => void this.hitByMonster(kind),
      },
      DEPTH_OVERLAY + 0.5,
    );
    this.stopMonsterTicker = startTicker(MONSTER_TICK_MS, () => this.monsters?.tick());
  }

  /** 광산 층의 몬스터(game/mine.ts): 던전과 같은 MonsterField를 혼자 쓴다. */
  private startMineMobs() {
    const myId = this.session.profile.id;
    this.monsters = this.mine.monsters(myId, () => this.monsterPlayers(myId), DEPTH_OVERLAY + 0.5);
    if (this.monsters) this.stopMonsterTicker = startTicker(MONSTER_TICK_MS, () => this.monsters?.tick());
  }

  private stopMonsters() {
    this.stopMonsterTicker?.();
    this.stopMonsterTicker = null;
    this.monsters?.destroy();
    this.monsters = null;
    this.workMonster = null;
  }

  /**
   * 작업장에 들어왔다: 그 작업장 몬스터(서버 workplace_monsters, 한 마리)를 던전과 같은 MonsterField로 돌린다.
   * 다시 생기는 때는 서버가 정한다. 생길 차례가 오면 서버에 한 번 더 물어 살아 있을 때만 만든다(다른 호스트가 잡았을 수 있음).
   * 보상은 없고, 쓰러지면 호스트 화면이 서버에 죽은 때를 적는다. 총알·칼은 사람과 몬스터 둘 다 맞힌다(작업장은 PK가 되는 곳).
   * 블록에 막히면 30초 뒤 옮긴다(openArea, monsters.ts STUCK_MS).
   */
  private async startWorkMonster(place: WorkId) {
    const state = await this.session.workplaceMonster(place);
    const kind = state && this.monsterKinds.find((k) => k.id === state.kind);
    if (!state || !kind || this.mapId !== place || this.monsters) return;
    const now = performance.now();
    const watch = { place, readyAt: now + state.waitMs, checkedAt: now, checking: false };
    this.workMonster = watch;
    const myId = this.session.profile.id;
    this.monsters = new MonsterField(
      this,
      [{ ...kind, count: 1 }],
      {
        myId,
        players: () => this.monsterPlayers(myId),
        walkable: (x, y) => this.world.isWalkable(x, y),
        safe: (x, y) => inWorkSafeZone(place, x, y),
        spawnTiles: workSpawnCandidates(place),
        send: (message) => this.session.sendMonster(message),
        onKillSeen: () => {},
        onMyKill: () => {},
        onHitMe: (k) => void this.hitByMonster(k),
        mayRespawn: () => this.workMonsterReady(),
        onDied: () => void this.workMonsterDied(),
        // 길은 쉼터를 지나지 않는다(몬스터가 쉼터 가장자리에 걸리지 않게).
        route: (from, to) => findPath(this.world, from, to, (x, y) => inWorkSafeZone(place, x, y)),
        openArea: () => workOpenArea(this.world, place),
      },
      DEPTH_OVERLAY + 0.5,
    );
    this.stopMonsterTicker = startTicker(MONSTER_TICK_MS, () => this.monsters?.tick());
  }

  /** 몬스터가 쫓을 수 있는 사람들(쓰러지지 않은 사람, 나 포함) */
  private monsterPlayers(myId: string) {
    const list: { id: string; x: number; y: number }[] = [];
    if (!this.down) list.push({ id: myId, ...this.me.tile });
    for (const [other, avatar] of this.others) if (!avatar.isDown) list.push({ id: other, ...avatar.tile });
    return list;
  }

  /** 작업장 몬스터가 지금 생겨도 되는지. 서버에 물은 지 5초가 지났으면 다시 묻고 답이 올 때까지는 만들지 않는다. */
  private workMonsterReady() {
    const watch = this.workMonster;
    if (!watch) return false;
    const now = performance.now();
    if (now < watch.readyAt) return false;
    if (now - watch.checkedAt < WORK_MONSTER_CHECK_MS) return true;
    if (!watch.checking) {
      watch.checking = true;
      void this.session.workplaceMonster(watch.place).then((state) => {
        watch.checking = false;
        const at = performance.now();
        // 실패하면 30초 뒤에 다시 묻는다.
        watch.readyAt = at + (state ? state.waitMs : WORK_MONSTER_RETRY_MS);
        watch.checkedAt = state ? at : 0;
      });
    }
    return false;
  }

  /** 호스트 화면에서 작업장 몬스터가 쓰러졌다: 바로 다시 생기지 않게 막고 서버에 죽은 때를 적는다. */
  private async workMonsterDied() {
    const watch = this.workMonster;
    if (!watch) return;
    watch.readyAt = Infinity;
    const state = await this.session.killWorkplaceMonster(watch.place);
    const at = performance.now();
    watch.readyAt = at + (state ? state.waitMs : WORK_MONSTER_RETRY_MS);
    watch.checkedAt = state ? at : 0;
  }

  /**
   * 내가 마지막 한 방을 친 몬스터의 보상을 받는다. 알림과 골드는 바로 보이고(받을 값은 몬스터 표에 있음),
   * 서버 답이 오면 서버 값으로 맞춘다. 서버가 0.3초 안에 다시 부르면 거절하므로 여러 마리를 한꺼번에 잡으면 차례로 부른다.
   */
  private queueKillClaim(kind: MonsterKind) {
    // 처치 골드 = 몬스터 골드 × (1 + LUK/300)(서버 kill_monster와 같은 식)
    const gold = this.economy.killGold(kind.gold);
    sound.play('kill');
    this.economy.setGold(this.economy.gold + gold);
    this.hud.toast(`${kind.name} 처치 · ${goldText(gold)}`, `경험치 +${kind.exp.toLocaleString()}`);
    this.killClaims = this.killClaims.then(() => this.claimKill(kind, gold));
  }

  private async claimKill(kind: MonsterKind, predicted: bigint) {
    const wait = this.lastKillClaimAt + KILL_CLAIM_GAP_MS - performance.now();
    if (wait > 0) await new Promise((resolve) => window.setTimeout(resolve, wait));
    this.lastKillClaimAt = performance.now();
    const reward = await this.session.killMonster(kind.id);
    if (!reward) {
      this.economy.setGold(this.economy.gold > predicted ? this.economy.gold - predicted : 0n);
      this.hud.toast('보상을 받지 못했습니다', '서버가 받아 주지 않았습니다. 던전 안에 살아 있는지 확인해 주세요');
      return;
    }
    this.economy.setGold(reward.gold);
    this.gainExp(BigInt(reward.level), reward.exp);
  }

  /** 몬스터에게 맞았다. 체력은 서버가 정하고, 다른 사람에게도 서버가 알린다. */
  private async hitByMonster(kind: MonsterKind) {
    if (this.down) return;
    const hp = await this.session.monsterHit(kind.id);
    if (hp !== null) this.onHp(this.session.profile.id, hp, null);
  }

  /** 몬스터를 잡은 자리에서 받은 골드가 떠오른다. */
  private floatGold(text: string, x: number, y: number) {
    const label = this.add
      .text(x, y - 24, text, { font: dotFont(24).font, color: '#f5c94f', stroke: '#2b1810', strokeThickness: 4 })
      .setOrigin(0.5, 1)
      .setDepth(DEPTH_DAYLIGHT - 1)
      .setScale(0.5);
    this.tweens.add({ targets: label, y: y - 44, alpha: 0, duration: 1100, ease: 'Sine.easeOut', onComplete: () => label.destroy() });
  }

  onFarmPlot(plot: Plot) {
    if (!this.farm) return;
    // 실시간 알림에는 닉네임이 없어 아는 것으로 채우고, 모르면 다시 읽는다.
    const known = this.farm.all.find((other) => other.owner === plot.owner)?.nickname;
    plot.nickname = known ?? (plot.owner === this.session.profile.id ? this.session.profile.nickname : '');
    this.farm.upsert(plot);
    if (!known && plot.owner !== this.session.profile.id) void this.reloadFarm();
  }

  onFarmPlotRemoved(x: number, y: number) {
    this.farm?.remove(x, y);
  }

  /** 농장에 들어왔다: 땅을 읽어 그리고, 블록은 내 땅의 빈 칸에만 놓게 한다. 울타리 입구 바로 안쪽 칸에는 놓지 못한다(서버 정책도 같음). */
  private startFarm() {
    const crops = new Map(this.economy.crops.map((crop) => [crop.id, crop]));
    const myId = this.session.profile.id;
    this.farm = new FarmField(this, crops, myId);
    this.world.buildFilter = (x, y) => {
      const plot = this.farm?.at(x, y);
      return !!plot && plot.owner === myId && !plot.crop && !isGate(x, y);
    };
    void this.reloadFarm();
  }

  private async reloadFarm() {
    const plots = await this.session.readFarm();
    if (plots && this.farm && this.mapId === 'farm') this.farm.setAll(plots);
  }

  /** 밭 위에 마우스를 올리면: 주인, 작물, 남은 시간, 칭찬·비난 수 */
  private plotTip(x: number, y: number) {
    if (!this.farm || !isPlot(x, y)) return null;
    const plot = this.farm.at(x, y);
    if (!plot) return '빈 땅';
    const who = `${ownerWord(plot, this.session.profile.id)} 땅`;
    const crop = plot.crop && this.farm.crop(plot.crop);
    if (!crop) return `${who} · 비어 있음`;
    return `${who} · ${cropStateText(plot, crop)} · ${votesText(plot)}`;
  }

  /**
   * 농장에서 F(휴대폰은 안내 창의 첫 버튼): 안내 창이 다루는 칸(farmTarget)에 창에 적힌 일을 한다. 내 다 자란 작물은 거두고
   * (씨앗을 들었으면 바로 심고), 자라는 작물은 칭찬하고, 내 빈 땅이면 든 씨앗을 심는다. 그런 칸이 있으면 할 일이 없어도 true(F로 일을 시작하지 않는다)
   */
  private farmKey() {
    if (!this.farm || !this.canAct) return false;
    const plot = this.farmTarget();
    if (!plot) return false;
    const { situation, seedId } = this.farmSituation(plot);
    const action = plotAction(situation);
    if (action === 'harvest') this.harvestPlot(plot, null);
    else if (action === 'replant' && seedId) this.harvestPlot(plot, cropOfSeed(seedId));
    else if (action === 'praise') this.voteCrop(plot, true);
    else if (action === 'plant' && seedId) this.plantSeed(plot, cropOfSeed(seedId));
    return true;
  }

  /** 안내 창의 [비난]: 자라는 작물을 비난한다(창 없이 바로, 한 칸씩). */
  private farmBlame() {
    const plot = this.farm ? this.farmTarget() : null;
    if (!plot) return;
    const { situation } = this.farmSituation(plot);
    if (plotSecond(situation) === 'blame') this.voteCrop(plot, false);
  }

  /** 농장에서 좌클릭: 마우스로 가리킨 손 닿는 칸(8방위 2칸)이 내 다 자란 작물이면 거두고(씨앗을 들었으면 바로 심음), 씨앗을 들었으면 심는다. 한 일이 있으면 true */
  private farmClick() {
    if (!this.farm || !this.canAct) return false;
    const tile = this.hoveredGround ?? this.hoveredBlock;
    if (!tile || !isPlot(tile.x, tile.y) || !inBuildReach(this.me.tile, tile)) return false;
    const plot = this.farm.at(tile.x, tile.y);
    const myId = this.session.profile.id;
    const held = this.inventory.selectedStack?.id;
    const seed = held && isSeed(held) ? cropOfSeed(held) : null;
    if (plot?.crop) {
      if (plot.owner === myId && this.farm.isRipe(plot)) {
        const sow = seed && this.economy.seedCount(seed) > 0 && !this.world.heightAt(tile.x, tile.y) ? seed : null;
        this.harvestPlot(plot, sow);
        return true;
      }
      return false;
    }
    if (seed) {
      if (!plot || plot.owner !== myId) this.notice('내 땅이 아닙니다', '');
      else if (this.world.heightAt(tile.x, tile.y)) this.notice('블록 있음', '');
      else this.plantSeed(plot, seed);
      return true;
    }
    return false;
  }

  /**
   * 칸 하나에 농장 요청을 보낸다. 그 칸에 가는 요청이 있거나 그 칸의 구획을 돌보는 중이면 보내지 않고(같은 칸만 막음),
   * 다른 칸이면 앞 요청을 기다리지 않는다. 보냈으면 true
   */
  private farmRequest(plot: Plot, run: () => Promise<void>) {
    const k = plot.x + plot.y * 1000;
    const sector = sectorOf(plot.x, plot.y);
    if (this.farmPending.has(k) || (sector && this.farmTending.has(sector.x0 + sector.y0 * 1000))) return false;
    const job = run().finally(() => this.farmPending.delete(k));
    this.farmPending.set(k, job);
    return true;
  }

  /** 지금 보일 때의 같은 칸 땅(요청을 보내는 동안 실시간 알림으로 바뀌었을 수 있다) */
  private plotNow(plot: Plot) {
    return this.farm?.at(plot.x, plot.y) ?? plot;
  }

  private plantSeed(plot: Plot, crop: CropId) {
    if (this.economy.seedCount(crop) <= 0) {
      this.notice(`${itemName(`seed_${crop}` as ItemId)} 0개`, '');
      return;
    }
    this.farmRequest(plot, () => this.sendPlant(plot, crop));
  }

  private async sendPlant(plot: Plot, crop: CropId) {
    const left = await this.session.plantCrop(plot.x, plot.y, crop);
    if (typeof left === 'string') {
      this.notice('심지 못했습니다', left === 'no seed' ? `${itemName(`seed_${crop}` as ItemId)} 0개` : '');
      return;
    }
    sound.play('plant');
    this.economy.setSeedCount(crop, left);
    this.farm?.upsert({ ...this.plotNow(plot), crop, plantedAt: Date.now(), praise: 0, blame: 0 });
  }

  /** 다 자란 내 작물을 거둔다. sow가 있으면 이어서 같은 칸에 그 씨앗을 심는다(서버 호출 2번, 2026-11-28 농장 UX 2번). */
  private harvestPlot(plot: Plot, sow: CropId | null) {
    this.farmRequest(plot, async () => {
      const result = await this.session.harvestPlot(plot.x, plot.y);
      if (typeof result === 'string') {
        this.notice('거두지 못했습니다', result === 'not ripe' ? '아직 다 자라지 않았습니다.' : '잠시 후 다시 시도해 주세요.');
        return;
      }
      sound.play('crop_harvest');
      this.economy.addCrop(result.crop, result.grade, result.count, result.stack);
      if (result.seedCount != null) this.economy.setSeedCount(result.crop, result.seedCount);
      this.farm?.upsert({ ...this.plotNow(plot), crop: null, plantedAt: null, praise: 0, blame: 0 });
      this.toastHarvest([result]);
      const farm = this.farm;
      if (farm) moments.harvest(result.crop, result.count, farm.all.some(p => p.owner === this.session.profile.id && farm.isRipe(p)));
      if (sow && this.economy.seedCount(sow) > 0 && this.mapId === 'farm') await this.sendPlant(plot, sow);
    });
  }

  /**
   * 거둔 알림: 2초 안에 거둔 것은 떠 있는 한 줄에 더한다(2026-11-28 농장 UX 6번, "가지 40개 거둠").
   * 작물·등급마다 개수를 모아 "가지 40개 · 칭찬 당근 8개 거둠"처럼 쓴다.
   */
  private toastHarvest(list: readonly { crop: CropId; grade: Grade; count: number }[]) {
    if (!list.length) return;
    const now = performance.now();
    let open = this.harvestToast;
    if (!open || now > open.until || !open.toast.alive) open = null;
    const piles = open?.piles ?? new Map<string, number>();
    for (const { crop, grade, count } of list) piles.set(`${grade}:${crop}`, (piles.get(`${grade}:${crop}`) ?? 0) + count);
    const words = [...piles].map(([k, n]) => {
      const [grade, crop] = k.split(':') as [Grade, CropId];
      return `${GRADE_NAME[grade]}${this.economy.cropInfo(crop)?.name ?? '작물'} ${n.toLocaleString()}개`;
    });
    const text = `${words.join(' · ')} 거둠`;
    if (open && open.toast.retitle(text)) open.until = now + HARVEST_TOAST_MS;
    else this.harvestToast = { toast: this.hud.toast(text), until: now + HARVEST_TOAST_MS, piles };
  }

  /**
   * 칭찬(good) 또는 비난: 창 없이 바로 보낸다(2026-11-28 농장 UX 3번). 받은 다음 누를 때를 적어 안내 창에 "다음 30분"으로 보이고,
   * 30분이 안 지나 거절되면 서버(my_vote_next)에서 그 때를 받아 적는다.
   */
  private voteCrop(plot: Plot, good: boolean) {
    this.farmRequest(plot, async () => {
      const result = await this.session.voteCrop(plot.x, plot.y, good);
      if (typeof result === 'string') {
        sound.play('deny');
        if (result === 'too soon') {
          const next = await this.session.myVoteNext(plot.x, plot.y);
          if (next) this.setVoteNext(plot, next);
        }
        return;
      }
      sound.play('ui_tab');
      this.setVoteNext(plot, Date.parse(result.next_at));
      const now = this.plotNow(plot);
      if (now.plantedAt === plot.plantedAt) this.farm?.upsert({ ...now, praise: result.praise, blame: result.blame });
    });
  }

  /** PC: F를 0.5초 누르고 있으면 셋 다 한 번에(거두기 → 심기 → 칭찬, 제가 정한 것, life-1127.md 2.2). 한 번 누를 때 한 번만 */
  private checkTendHold() {
    const since = this.keys.workHeldSince;
    if (since === null) {
      this.tendHeldDone = false;
      return;
    }
    if (this.tendHeldDone || performance.now() - since < TEND_HOLD_MS) return;
    this.tendHeldDone = true;
    if (this.canAct) this.farmTend(null);
  }

  /**
   * 한 번에 돌보기(2026-11-28 농장 UX, SQL tend_plots, 농장 1-1에서 버튼 셋): 안내 창이 다루는 칸이 든 6×6 구획의 내 땅을 한 번에
   * 거두기('harvest')·심기('plant', 든 씨앗)·칭찬하기('praise'), null이면 셋 다(F 길게 누르기). 그 구획에 가는 한 칸 요청이 있으면 끝나기를 기다렸다 보낸다.
   * 결과는 알림 한 줄("가지 120개 거둠 · 30칸 심음 · 30칸 칭찬", 하나도 없으면 그 일의 0).
   */
  private farmTend(act: TendAct | null) {
    const plot = this.farm ? this.farmTarget() : null;
    const myId = this.session.profile.id;
    if (!plot || plot.owner !== myId) return;
    const sector = sectorOf(plot.x, plot.y);
    if (!sector) return;
    const sk = sector.x0 + sector.y0 * 1000;
    if (this.farmTending.has(sk)) return;
    this.farmTending.add(sk);
    const held = this.inventory.selectedStack?.id;
    const seed = held && isSeed(held) ? cropOfSeed(held) : null;
    const inSector = (k: number) => {
      const x = k % 1000;
      const y = Math.floor(k / 1000);
      return x >= sector.x0 && x < sector.x0 + 6 && y >= sector.y0 && y < sector.y0 + 6;
    };
    const waiting = [...this.farmPending].filter(([k]) => inSector(k)).map(([, job]) => job);
    void this.sendTend(plot, sector, seed, act, waiting).finally(() => this.farmTending.delete(sk));
  }

  private async sendTend(plot: Plot, sector: { x0: number; y0: number }, seed: CropId | null, act: TendAct | null, waiting: Promise<void>[]) {
    await Promise.all(waiting);
    const myId = this.session.profile.id;
    // 앞 요청이 이 구획 칸을 바꾼 뒤의 모습과 견주어 이번에 칭찬한 칸을 안다.
    const before = new Map<number, Plot>();
    for (let y = sector.y0; y < sector.y0 + 6; y++) {
      for (let x = sector.x0; x < sector.x0 + 6; x++) {
        const p = this.farm?.at(x, y);
        if (p && p.owner === myId) before.set(x + y * 1000, p);
      }
    }
    const result = await this.session.tendPlots(plot.x, plot.y, seed && this.economy.seedCount(seed) > 0 ? seed : null, act);
    if (typeof result === 'string') {
      this.notice('돌보지 못했습니다', '잠시 후 다시 시도해 주세요.');
      return;
    }
    const now = Date.now();
    for (const fresh of result.plots) {
      fresh.nickname = this.session.profile.nickname;
      const old = before.get(fresh.x + fresh.y * 1000);
      if (fresh.crop && (!old || old.plantedAt !== fresh.plantedAt || fresh.praise > old.praise)) {
        this.setVoteNext(fresh, now + VOTE_GAP_MS);
      }
      if (this.mapId === 'farm') this.farm?.upsert(fresh);
    }
    for (const { crop, grade, count, stack } of result.harvested) this.economy.addCrop(crop, grade, count, stack);
    for (const [crop, count] of result.savedSeeds) this.economy.setSeedCount(crop, count);
    if (seed && result.seeds !== null) this.economy.setSeedCount(seed, result.seeds);
    if (result.harvested.length) sound.play('crop_harvest');
    else if (result.planted) sound.play('plant');
    const parts: string[] = [];
    if (result.harvested.length) {
      const words = result.harvested.map(({ crop, grade, count }) => `${GRADE_NAME[grade]}${this.economy.cropInfo(crop)?.name ?? '작물'} ${count.toLocaleString()}개`);
      parts.push(`${words.join(' · ')} 거둠`);
    }
    if (result.planted) parts.push(`${result.planted}칸 심음`);
    if (result.praised) parts.push(`${result.praised}칸 칭찬`);
    this.hud.toast(parts.length ? parts.join(' · ') : TEND_NONE[act ?? 'all']);
  }

  /**
   * 남의 땅 한 번에 비난하기(2026-12-01 사용자 "상대방 농작물에 들어서면 한 번에 비난하기 기능도 추가", SQL blame_plots):
   * 안내 창이 다루는 칸 주인의 땅 가운데 그 칸이 든 6×6 구획 안의 자라는 작물을 한 번에 비난한다(한 칸 비난과 같은 30분 규칙).
   * 그 구획에 가는 한 칸 요청이 있으면 끝나기를 기다렸다 보낸다. 결과는 알림 한 줄("12칸 비난", 없으면 "비난한 칸 0").
   */
  private farmBlameAll() {
    const plot = this.farm ? this.farmTarget() : null;
    if (!plot || plot.owner === this.session.profile.id) return;
    const sector = sectorOf(plot.x, plot.y);
    if (!sector) return;
    const sk = sector.x0 + sector.y0 * 1000;
    if (this.farmTending.has(sk)) return;
    this.farmTending.add(sk);
    const inSector = (k: number) => {
      const x = k % 1000;
      const y = Math.floor(k / 1000);
      return x >= sector.x0 && x < sector.x0 + 6 && y >= sector.y0 && y < sector.y0 + 6;
    };
    const waiting = [...this.farmPending].filter(([k]) => inSector(k)).map(([, job]) => job);
    void this.sendBlameAll(plot, waiting).finally(() => this.farmTending.delete(sk));
  }

  private async sendBlameAll(plot: Plot, waiting: Promise<void>[]) {
    await Promise.all(waiting);
    const result = await this.session.blamePlots(plot.x, plot.y);
    if (typeof result === 'string') {
      sound.play('deny');
      this.notice('비난하지 못했습니다', '잠시 후 다시 시도해 주세요.');
      return;
    }
    const blamed = new Set(result.cells.map(({ x, y }) => x + y * 1000));
    for (const fresh of result.plots) {
      fresh.nickname = this.farm?.at(fresh.x, fresh.y)?.nickname ?? plot.nickname;
      if (blamed.has(fresh.x + fresh.y * 1000)) this.setVoteNext(fresh, result.nextAt);
      if (this.mapId === 'farm') this.farm?.upsert(fresh);
    }
    if (result.blamed) sound.play('ui_tab');
    this.hud.toast(result.blamed ? `${result.blamed}칸 비난` : '비난한 칸 0');
  }

  /**
   * 안내 창 씨앗 고르기 칸을 누르면 그 씨앗을 든다(2026-11-28 농장 UX 4번): 단축키 칸에 있으면 그 칸을 고르고,
   * 없으면 지금 든 칸이 씨앗이거나 비었으면 그 칸에, 아니면 빈 칸에, 빈 칸도 없으면 지금 든 칸에 넣는다(제가 정한 것).
   * 넣은 것은 목록에 그대로 남는다(Inventory.put).
   */
  private holdSeed(crop: CropId) {
    const id = `seed_${crop}` as ItemId;
    const inv = this.inventory;
    const at = inv.hotbarIndexOf(id);
    if (at >= 0) {
      inv.select(at);
      return;
    }
    const onHotbar = inv.selected < HOTBAR_SIZE;
    const current = onHotbar ? inv.slots[inv.selected] : undefined;
    const empty = inv.slots.indexOf(null);
    let target: number;
    if (onHotbar && (current === null || (current && isSeed(current.id)))) target = inv.selected;
    else if (empty >= 0) target = empty;
    else target = onHotbar ? inv.selected : 0;
    inv.put(target, id);
    inv.select(target);
  }

  // ───────── 캠프파이어(2026-11-28, campfire.ts, 기획 4 life-1127.md 4-1) ─────────

  /**
   * 모닥불 불꽃 한 장을 (gx, gy) 땅 점에서 lift px 위에 세우고 FLAME_MS(90ms)마다 다음 장으로 넘긴다(프레임이 바뀔 때만 setFrame).
   * 캠프파이어 맵 불티(campEmbers)도 같은 타이머로 넘긴다.
   */
  private showCampFlame(art: FlameArt, gx: number, gy: number, lift: number) {
    this.ensureFrames(art);
    const ground = gridToWorld(gx, gy);
    const at = { x: ground.x, y: ground.y - lift };
    const image = this.add
      .image(at.x, at.y, art.sprite, '0')
      .setOrigin(art.ax / art.w, art.ay / art.h)
      .setDepth(depthOf(24, 24) + 0.01);
    this.mapImages.push(image);
    this.campFlame = { image, base: art, art, frame: 0, at };
    this.campEmbers = null;
    this.campFlameTimer?.remove();
    this.campFlameTimer = this.time.addEvent({
      delay: FLAME_MS,
      loop: true,
      callback: () => {
        const flame = this.campFlame;
        if (!flame) return;
        // 큰 불꽃이 끝나면 보통 불꽃으로 돌아온다.
        if (flame.art !== flame.base && this.time.now >= this.flareUntil) this.setFlameArt(flame.base);
        flame.frame = (flame.frame + 1) % flame.art.frames;
        flame.image.setFrame(String(flame.frame));
        const embers = this.campEmbers;
        if (embers) {
          embers.frame = (embers.frame + 1) % embers.art.frames;
          embers.image.setFrame(String(embers.frame));
        }
      },
    });
  }

  /** 캠프파이어 맵 큰 불 위로 늘 오르는 불티(camp-map.json v2.fire.embers): 불과 같은 땅 점에서 embersLift 위, 불꽃보다 앞 */
  private showCampEmbers() {
    const art = CAMP_FIRE.embers;
    this.ensureFrames(art);
    const ground = gridToWorld(CAMP_FIRE.gx, CAMP_FIRE.gy);
    const image = this.add
      .image(ground.x, ground.y - CAMP_FIRE.embersLift, art.sprite, '0')
      .setOrigin(art.ax / art.w, art.ay / art.h)
      .setDepth(depthOf(24, 24) + 0.015);
    this.mapImages.push(image);
    this.campEmbers = { image, art, frame: 0 };
  }

  /** 가로로 늘어선 프레임 그림에 '0'~'n−1' 프레임을 만든다(처음 한 번). */
  private ensureFrames(art: FlameArt) {
    this.spriteTexture(art.sprite);
    const texture = this.textures.get(art.sprite);
    for (let i = 0; i < art.frames; i++) if (!texture.has(String(i))) texture.add(String(i), 0, i * art.w, 0, art.w, art.h);
  }

  private setFlameArt(art: FlameArt) {
    const flame = this.campFlame;
    if (!flame) return;
    this.ensureFrames(art);
    flame.art = art;
    flame.frame = flame.frame % art.frames;
    flame.image.setTexture(art.sprite, String(flame.frame)).setOrigin(art.ax / art.w, art.ay / art.h);
  }

  /**
   * 캠프파이어 맵(디자인 세션 14 camp-map.json v2·wide): 바닥 그림 한 장(밤 색을 곱함), 가운데 큰 불꽃과 불티, 맵 밖 하늘 층, 카메라를 캐릭터보다 위로.
   * 소품·나무는 showMap의 건물·나무 반복문이 놓고 밤 색을 곱한다. 길 안내 이름표는 없다(2026-11-28 wide.sign null).
   */
  private showCampMap() {
    const [x0, y0, x1] = CAMP_AREA;
    this.spriteTexture(CAMP_FLOOR);
    const floor = this.add
      .image(gridToWorld(x0, x1 + 1).x, gridToWorld(x0, y0).y, CAMP_FLOOR)
      .setOrigin(0, 0)
      .setDepth(DEPTH_INTERIOR);
    this.mapImages.push(floor);
    this.floorTinted.push(floor);
    this.showCampFlame(CAMP_FIRE.art, CAMP_FIRE.gx, CAMP_FIRE.gy, CAMP_FIRE.lift);
    this.showCampEmbers();
    this.campSky.show(gridToWorld(x0, y0).y);
    this.liftCampCamera();
  }

  /** 캠프파이어 맵: 카메라가 캐릭터보다 위를 보게 해 하늘을 넓힌다(데스크톱·폭 620px 이하 모두 100px, 2판). */
  private liftCampCamera() {
    const cam = this.cameras.main;
    cam.setFollowOffset(0, cam.width <= MOBILE_WIDTH ? CAMP_CAMERA_LIFT.mobile : CAMP_CAMERA_LIFT.desktop);
  }

  /** 맵을 떠날 때: 불꽃 타이머·하늘 층·확인 창을 치우고, 캠프파이어 맵에서만 쓰는 그림을 GPU에서 뺀다. */
  private leaveCamp() {
    this.campFlameTimer?.remove();
    this.campFlameTimer = null;
    this.campFlame = null;
    this.campEmbers = null;
    this.campFireLight = null;
    this.flareTween?.remove();
    this.flareTween = null;
    this.flareUntil = 0;
    this.fuelModal?.close();
    this.fuelModal = null;
    this.campArtUsed = this.campSky.active;
    this.campSky.hide();
  }

  /** 캠프파이어 맵에서만 쓴 그림을 GPU에서 뺀다. 그 그림을 쓴 물체를 모두 지운 뒤(clearMap 끝)에 부른다. */
  private dropCampTextures() {
    if (!this.campArtUsed) return;
    this.campArtUsed = false;
    for (const name of CAMP_ONLY_TEXTURES) if (this.textures.exists(name)) this.textures.remove(name);
  }

  /** 요리 설비에 맞닿은 칸에서 F(휴대폰은 그 설비를 누름): 요리 창을 연다. 그런 칸이면 true */
  private cookKey(tapped?: Tile) {
    if (!this.cookWindow || !this.canAct) return false;
    const { x, y } = this.me.tile;
    const place = tapped ? cookPlaceTapped(this.mapId, this.me.tile, tapped) : cookPlaceAt(this.mapId, x, y);
    if (!place) return false;
    // 서버가 내가 있는 맵을 본다: 자리 저장이 닿은 뒤에 연다.
    void this.session.flush();
    this.cookWindow.open(place);
    return true;
  }

  /**
   * 캠프파이어 맵 고리 16칸에서 F(휴대폰은 불을 누름): 확인 창 "장작을 넣으시겠습니까?" [확인] [취소](2026-11-28 사용자 "담백한 멘트").
   * 1분 안에 다시 누르면 아무 일도 없다(확인 창도 뜨지 않음). 그런 칸이면 true(F로 다른 일을 하지 않음).
   */
  private campFuelKey() {
    if (this.mapId !== 'campfire' || !this.canAct || !isFuelTile(this.me.tile.x, this.me.tile.y)) return false;
    if (this.fuelBusy || this.time.now - this.lastFuelAt < FUEL_GAP_MS) return true;
    const root = document.getElementById('hud');
    if (!root) return true;
    markPressed('campfire:fuel');
    const modal = new Modal(root, 'camp-fuel', '장작을 넣으시겠습니까?');
    this.fuelModal = modal;
    modal.button('확인', () => void this.throwLog(), true);
    modal.button('취소', () => undefined);
    modal.whenClosed(() => {
      if (this.fuelModal === modal) this.fuelModal = null;
    });
    return true;
  }

  /** 서버에 장작을 넣고(throw_log) 던지기·큰 불꽃을 보이고 같은 맵 사람에게 알린다. 골드는 숫자만 바뀐다. */
  /** 불 둘레의 가까운 칸까지 걸어가서 장작 넣기를 묻는다 */
  private goFuel() {
    if (this.campFuelKey()) return;
    const me = this.me.tile;
    const far = (t: Tile) => Math.hypot(t.x - me.x, t.y - me.y);
    const ring = Array.from({ length: 25 }, (_, i) => ({ x: 21 + (i % 5), y: 21 + Math.floor(i / 5) }));
    const [stand] = ring.filter((t) => isFuelTile(t.x, t.y) && this.world.isWalkable(t.x, t.y)).sort((a, b) => far(a) - far(b));
    if (!stand) return;
    this.walkTo(stand);
    this.fuelGoal = true;
  }

  private async throwLog() {
    if (this.fuelBusy) return;
    this.fuelBusy = true;
    const result = await this.session.throwLog();
    this.fuelBusy = false;
    if (result === 'too soon') {
      this.lastFuelAt = this.time.now;
      return;
    }
    if (typeof result === 'string') {
      if (result === 'failed') this.notice('넣지 못했습니다', '잠시 후 다시 시도해 주세요.');
      return;
    }
    this.lastFuelAt = this.time.now;
    this.economy.setGold(result.gold);
    this.economy.setCampfireLogs(result.total);
    // 하루 첫 장작이면 서버가 펫 친밀도 +3을 더했다(throw_log). 막대를 맞춘다.
    void this.petCare?.refresh();
    if (this.mapId !== 'campfire') return;
    this.playFuel(this.me);
    this.session.sendFuel();
  }

  /** 다른 사람이 장작을 넣었다: 그 사람 자리에서 던지기와 큰 불꽃 */
  onFuel(id: string) {
    if (this.mapId !== 'campfire') return;
    const avatar = this.others.get(id);
    if (avatar) this.playFuel(avatar, id);
  }

  /**
   * 장작 넣기 연출(camp-map.json fuel.sequence): 손 높이(발에서 20px 위)에서 장작 한 장이 불꽃 아래(화덕 가운데에서 10px 위)까지
   * 0.4초 포물선(가운데 26px 솟음) → 불꽃이 1.6초 큰 불(2판 blaze-flare), 튀는 불티 여섯 장 한 번, 불빛 1.35배에서 천천히 1로.
   */
  private playFuel(from: Avatar, who?: string) {
    const flame = this.campFlame;
    if (!flame) return;
    const start = { x: from.sprite.x, y: from.sprite.y - FUEL.hand };
    const end = { x: flame.at.x, y: flame.at.y + CAMP_FIRE.lift - FUEL.target };
    this.spriteTexture('camp/log-throw');
    const log = this.add.image(start.x, start.y, 'camp/log-throw').setDepth(flame.image.depth + 0.001);
    this.tweens.addCounter({
      from: 0,
      to: 1,
      duration: FUEL.throwMs,
      onUpdate: (tween) => {
        const t = tween.getValue() ?? 0;
        log.setPosition(start.x + (end.x - start.x) * t, start.y + (end.y - start.y) * t - Math.sin(t * Math.PI) * FUEL.arc);
        log.setRotation(t * Math.PI * 1.5);
      },
      onComplete: () => {
        log.destroy();
        this.flare(end);
      },
    });
    sound.play('strike_wood', who ? { at: from.tile, who } : {});
  }

  private flare(at: { x: number; y: number }) {
    if (!this.campFlame) return;
    this.flareUntil = this.time.now + FUEL.flareMs;
    this.setFlameArt(BLAZE_FLARE);
    sound.play('torch_on', { at: { x: 23, y: 23 } });
    // 불티 여섯 장(80ms) 한 번
    this.ensureFrames(SPARKS);
    const sparks = this.add
      .image(at.x, at.y, SPARKS.sprite, '0')
      .setOrigin(SPARKS.ax / SPARKS.w, SPARKS.ay / SPARKS.h)
      .setDepth((this.campFlame?.image.depth ?? 0) + 0.002);
    let frame = 0;
    this.time.addEvent({
      delay: FUEL.sparkMs,
      repeat: SPARKS.frames - 1,
      callback: () => {
        frame++;
        if (frame >= SPARKS.frames) sparks.destroy();
        else sparks.setFrame(String(frame));
      },
    });
    // 불빛 1.35배에서 1.6초 동안 1로
    const light = this.campFireLight;
    if (light) {
      this.flareTween?.remove();
      this.flareTween = this.tweens.addCounter({
        from: FUEL.boost,
        to: 1,
        duration: FUEL.flareMs,
        onUpdate: (tween) => light.setStrength(Math.round((tween.getValue() ?? 1) * 20) / 20),
      });
    }
  }

  onConnection(connected: boolean, reason: string | null) {
    this.hud.setConnected(connected, reason);
  }

  // ───────── 펫(2026-11-28 코드 묶음 7, pets.md·pet-care-1127.md) ─────────

  /** 이동 알림에 싣는 '종류:기분:이름'(바뀌면 횃불·무기와 같은 0.3초 묶음으로 알림) */
  private petKey() {
    const pet = this.currentPet();
    return pet ? `${pet.kind}:${pet.mood}:${pet.name ?? ''}` : '';
  }

  /** 작별 연출 중(끝날 때까지 펫 그림을 남김) */
  private farewelling = false;

  /** 내 펫 그림을 PetCare에 맞춘다(고름·입양·잃음·기분). 다른 사람에게 바뀐 것을 알린다. */
  syncMyPet() {
    if (!this.me || this.farewelling) return;
    const kind = this.petCare?.kind ?? null;
    this.me.setPet(kind, null, kind ? this.petCare!.zero : false);
    if (this.petKey() !== this.petSent) this.queueTorchAnnounce();
  }

  /** 작별 연출(내 펫이 보일 때만, 약 2초). 끝나면 done */
  petFarewell(done: () => void) {
    const pet = this.me?.pet;
    if (!pet || !pet.visibleNow) {
      this.me?.setPet(null);
      done();
      return;
    }
    this.farewelling = true;
    // 0.3초 뒤 일어나 돌아보며 말없음(9-4, 2026-11-28 말투 "..!!")
    this.time.delayedCall(300, () => this.petSay(FAREWELL_LINE));
    pet.farewell(() => {
      this.farewelling = false;
      this.syncMyPet();
      done();
    });
  }

  /** 돌볼 수 있는 때(다른 창이 열렸거나 쓰러졌거나 맵을 옮기는 중이면 안 됨, 기획 3.1) */
  /**
   * 펫 창 돌보기: 내 펫이 있고 쓰러지거나 맵을 옮기는 중이 아니면 된다. 다른 창(새 소식 창 포함)이 떠 있어도 펫 창 단추는 눌린다
   * (2026-11-29 PM이 정함. 전에는 canAct라 새 소식 창이 떠 있으면 단추를 눌러도 아무 일이 없었다).
   */
  get canCarePet() {
    return !!this.me?.pet && !this.traveling && !this.down && !this.advBusy;
  }

  /** 펫이 무릎·침대 위에서 자는 중 */
  get petAsleep() {
    return this.me?.pet?.asleep ?? false;
  }

  /** 맵 위 돌보기 동작(내 화면에만) */
  playPetCare(kind: 'pat' | 'praise' | 'feed' | 'shake' | 'shakeOnly' | 'play', hearts: boolean) {
    this.me?.pet?.playCare(kind, hearts);
  }

  /** 펫 머리 위 말풍선(2.5초, 내 화면에만) */
  petSay(text: string) {
    if (!this.me?.pet) return;
    // 채팅 [펫] 탭(2026-11-30 ⑥): 내 펫의 말은 모두 여기를 지난다(답·혼잣말·돌보기 답·기회·작별).
    this.onPetLine?.(petNameOf(this.me.pet.kind, this.petCare?.state?.name), text);
    if (!this.petBubble) {
      const hud = document.getElementById('hud');
      if (!hud) return;
      // 내 펫 머리 위 말풍선도 맵에 붙은 글자라 화면 판 아래 층에 단다(2026-12-06, nametags.ts mapTagLayer)
      const root = mapTagLayer(hud);
      this.petBubble = document.createElement('div');
      this.petBubble.className = 'player-tag pet-say';
      const bubble = document.createElement('div');
      bubble.className = 'bubble';
      this.petBubble.append(bubble);
      root.append(this.petBubble);
    }
    (this.petBubble.firstChild as HTMLElement).textContent = text;
    this.petBubble.hidden = false;
    this.chatter.bump('pet:me', this.time.now);
    window.clearTimeout(this.petBubbleTimer);
    this.petBubbleTimer = window.setTimeout(() => {
      if (this.petBubble) this.petBubble.hidden = true;
    }, PET_BUBBLE_MS);
  }

  /** 말 목록의 곳(캠프파이어 곁·캠프파이어 맵·모험·농장)과 한국 시간 시 */
  petTalkPlace(): { place: 'campfire' | 'campfireMap' | 'adventure' | 'farm' | null; hour: number } {
    const hour = (new Date().getUTCHours() + 9) % 24;
    const seat = this.seated?.seat;
    if (this.mapId === 'campfire') return { place: 'campfireMap', hour };
    if (seat && campSeatAt(this.mapId, seat.x, seat.y)) return { place: 'campfire', hour };
    if (isAdventure(this.mapId)) return { place: 'adventure', hour };
    if (this.mapId === 'farm') return { place: 'farm', hour };
    return { place: null, hour };
  }

  /** 맵 위 내 펫을 눌렀으면 쓰다듬기(기획 3.1). 눌렀으면 true */
  /**
   * 맵 위 펫을 눌렀으면 내 펫은 쓰다듬기, 남의 펫은 그 펫 돌보기 창(2026-11-30 ③). 펫 그림 둘레(발밑 좌우 9, 위 16·아래 3)를 누른 것으로 보고,
   * 여럿이 겹치면 누른 자리에서 가장 가까운 펫(제가 정한 것). 눌렀으면 true
   */
  private clickPet(wx?: number, wy?: number) {
    const at = wx === undefined || wy === undefined ? this.pointerWorld() : { x: wx, y: wy };
    const reach = (pet: PetFollower | null | undefined) => {
      if (!pet?.visibleNow) return Infinity;
      const { x, y } = pet.anchor;
      if (Math.abs(at.x - x) > 9 || at.y < y - 16 || at.y > y + 3) return Infinity;
      return Math.hypot(at.x - x, at.y - (y - 6));
    };
    let best: string | null = null;
    let bestD = this.onPetClick ? reach(this.me?.pet) : Infinity;
    if (this.onOtherPetClick) {
      for (const [id, avatar] of this.others) {
        const d = reach(avatar.pet);
        if (d < bestD) {
          bestD = d;
          best = id;
        }
      }
    }
    if (bestD === Infinity) return false;
    if (best) this.onOtherPetClick!(best);
    else this.onPetClick!();
    return true;
  }

  /** 펫 그림을 누름(main.ts가 상태 창의 쓰다듬기로 잇는다) */
  onPetClick: (() => void) | null = null;

  // ───────── 부재 중 친구·우편함(2026-12-04, PM 기획 plan-xmas-friends-1204.md 1·2) ─────────

  /** 우편함을 누르거나 그 칸에 섰다 */
  onMailbox: (() => void) | null = null;
  /** 부재 중 친구나 접속한 다른 사람을 눌렀다(seenAt은 부재 중 친구만) */
  onPersonCard: ((person: { id: string; nickname: string; title: string | null; seenAt: number | null }) => void) | null = null;

  /** 접속자 명단이 바뀜(main.ts가 세션에서 넘김): 들어온 친구는 일어나고, 나간 친구는 앉는다. */
  setOnlineIds(ids: ReadonlySet<string>) {
    this.away.setOnline(ids);
  }

  // ───────── 크리스마스(2026-12-04, xmas.ts) ─────────

  /**
   * 밤 전구 빛(가산 혼합, 밤 덮개 위): 트리는 장식을 구운 빛 그림(트리 그림 자리도 둔다), 그 밖(시작마을 건물, 2026-12-07)은 key 그림을 그 자리에 둔다.
   * 진하기는 시간대를 따른다. 만든 그림을 돌려준다.
   */
  private addXmasGlow(name: string, left: number, top: number) {
    let key = name;
    if (name === XMAS_TREE.sprite) {
      this.xmasTreeAt = { x: left, y: top };
      key = 'xmas-tree-glow';
      if (!this.textures.exists(key)) this.textures.addCanvas(key, paintTreeGlow(this.xmasTree?.ornaments ?? []));
    } else this.spriteTexture(key as SpriteName);
    const glow = this.add
      .image(left, top, key)
      .setOrigin(0, 0)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(DEPTH_DAYLIGHT + 0.2)
      .setAlpha(XMAS_GLOW_ALPHA[this.dayPhase]);
    this.mapImages.push(glow);
    this.xmasGlows.push(glow);
    return glow;
  }

  /**
   * 디자인 세션 14 최종 눈 덮인 그림(xmas/snow/<이름>.png, 같은 크기·땅 점)이 있는 그림은 그것으로, 없으면(작업장 자원 등) 위 가장자리 눈 규칙으로
   * 만든 사본으로 바꿔 낀다. 시작마을·낚시터는 최종 그림이 있는 것만 바꾼다(건물·나무 띠 프레임도 같은 이름으로 옮김).
   */
  private capSnow(rule: boolean) {
    for (const image of this.mapImages) {
      // 탈것 그림처럼 맵을 떠나기 전에 치운 그림은 건너뛴다.
      if (!(image instanceof Phaser.GameObjects.Image) || !image.active) continue;
      const key = image.texture.key;
      if (key.endsWith('@snow') || key.startsWith('ground') || key.startsWith('xmas') || key.startsWith('__')) continue;
      // 건물 문 여닫힘 그림(언덕 방식 맵의 건물, 2026-12-24)은 장마다 프레임을 나중에 달므로 눈 사본으로 바꾸지 않는다.
      if (key.startsWith('doors/')) continue;
      const snowy = this.snowyTexture(key, rule);
      if (snowy) image.setTexture(snowy, this.snowyFrame(key, snowy, image.frame.name));
    }
  }

  /** 그림 key에 눈을 얹은 사본 텍스처(그림이 있으면 그것, rule이면 위쪽 가장자리를 칠한 것). 눈을 얹지 않는 그림이면 null */
  private snowyTexture(key: string, rule: boolean, map = this.mapId): string | null {
    if (key.startsWith('field/')) return null;
    // 대표 장소와 유적(land/, ruin/)은 어두운 돌이라 얇은 눈 테두리는 보이지 않아 어느 맵에서나 두껍게 얹는다.
    if (DEEP_SNOW_MAPS.has(map) || /^(orchard|land|ruin|ranch)\//.test(key) || (map === DEFAULT_MAP && isTownDeepSnow(key))) return this.deepSnowTexture(key);
    if ((XMAS_SNOWY as readonly string[]).includes(key)) {
      const snowy = `${key}@snow`;
      if (!this.textures.exists(snowy)) {
        const made = this.textures.addImage(snowy, sprite(`xmas/snow/${key}` as SpriteName))!;
        const from = this.textures.get(key);
        for (const frame of from.getFrameNames()) {
          const f = from.get(frame);
          made.add(frame, 0, f.cutX, f.cutY, f.cutWidth, f.cutHeight);
        }
      }
      return snowy;
    }
    // 전구가 함께 그려진 지붕 눈은 크리스마스에 쓰고, 겨울에는 건물 그림에 눈을 따로 얹는다.
    const cap = map === DEFAULT_MAP ? villageCap(key) : null;
    if (cap) {
      if (!XMAS) return this.deepSnowTexture(key);
      return hasSprite(cap.cap) ? this.capTexture(key, cap.cap, cap.flip) : null;
    }
    // 소품 뒷모습(2026-12-07)은 눈 덮인 최종 그림이 없어 위 가장자리 규칙으로 눈을 얹는다(제가 정한 것).
    if (!rule && !(map === DEFAULT_MAP && isVillageArt(key))) return null;
    const source = this.textures.get(key).getSourceImage() as { width?: number; height?: number };
    if (!source.width || !source.height || source.width > 1024 || source.height > 1024) return null;
    return snowCapTexture(this, key);
  }

  /** 눈이 깊은 맵: 그림 key에 두꺼운 눈을 얹은 사본(art/deepSnow.ts). 크리스마스의 사본(key@snow)과 이름이 다르다. 여러 그림을 모은 큰 시트는 얹지 않는다. */
  private deepSnowTexture(key: string): string | null {
    const made = `${key}@deep@snow`;
    if (this.textures.exists(made)) return made;
    const from = this.textures.get(key);
    const source = from.getSourceImage() as CanvasImageSource & { width: number; height: number };
    if (key.startsWith('room/') || !source.width || source.width > 1024 || source.height > 1024) return null;
    const to = this.textures.addCanvas(made, deepSnowArt(source, source.width, source.height, key));
    if (!to) return null;
    for (const name of from.getFrameNames()) {
      const f = from.get(name);
      to.add(name, 0, f.cutX, f.cutY, f.cutWidth, f.cutHeight);
    }
    return made;
  }

  /** 눈이 깊은 맵에 붙은 꾸밈(블록 그림 시트의 한 프레임)을 두꺼운 눈을 얹은 같은 크기 사본으로 바꿔 낀다. */
  private snowOver(image: Phaser.GameObjects.Image, town = false) {
    if (!town && !DEEP_SNOW_MAPS.has(this.mapId)) return;
    const { texture, frame } = image;
    // 시작마을 꾸밈(2026-12-24)은 눈 판 프레임이 따로 있는 블록이면 그대로 둔다.
    if (town && (texture.key.endsWith('@snow') || String(frame.name).endsWith('_snow'))) return;
    const made = `${texture.key}:${frame.name}@snow`;
    if (!this.textures.exists(made)) {
      const cut = document.createElement('canvas');
      cut.width = frame.cutWidth;
      cut.height = frame.cutHeight;
      cut.getContext('2d', { willReadFrequently: true })!.drawImage(texture.getSourceImage() as CanvasImageSource, frame.cutX, frame.cutY, cut.width, cut.height, 0, 0, cut.width, cut.height);
      // 시작마을의 꽃과 덤불은 잎의 밝은 자리까지 덮는다(deepSnowArt의 잎 규칙은 이름으로 고른다).
      this.textures.addCanvas(made, deepSnowArt(cut, cut.width, cut.height, town && isTownLeafy(String(frame.name)) ? `${frame.name} bush` : String(frame.name)));
    }
    image.setTexture(made);
  }

  /** 그림 key 위에 같은 크기 겹침 그림 cap(flip이면 좌우로 뒤집어)을 얹은 사본 텍스처 key@snow. 프레임도 같은 이름·자리로 옮긴다(snowCapTexture와 같음). */
  private capTexture(key: string, cap: SpriteName, flip: boolean) {
    const made = `${key}@snow`;
    if (this.textures.exists(made)) return made;
    const from = this.textures.get(key);
    const source = from.getSourceImage() as CanvasImageSource & { width: number; height: number };
    const canvas = document.createElement('canvas');
    canvas.width = source.width;
    canvas.height = source.height;
    // CPU 캔버스: GPU 캔버스는 텍스처로 올릴 때 다시 읽어 와 한 장에 5~8ms가 든다(adventureField.ts CPU_CANVAS와 같음).
    const g = canvas.getContext('2d', { willReadFrequently: true })!;
    g.drawImage(source, 0, 0);
    if (flip) {
      g.translate(canvas.width, 0);
      g.scale(-1, 1);
    }
    g.drawImage(sprite(cap), 0, 0);
    const texture = this.textures.addCanvas(made, canvas)!;
    for (const frame of from.getFrameNames()) {
      const f = from.get(frame);
      texture.add(frame, 0, f.cutX, f.cutY, f.cutWidth, f.cutHeight);
    }
    return made;
  }

  /** 눈 사본에 원본 프레임 frame이 없으면 같은 자리로 단다(사본을 만든 뒤에 생긴 프레임: 돌린 화면의 소품 띠, 2026-12-06 작업장 Q/E). */
  private snowyFrame(key: string, snowy: string, frame: string) {
    const made = this.textures.get(snowy);
    if (!made.has(frame)) {
      const f = this.textures.get(key).get(frame);
      made.add(frame, 0, f.cutX, f.cutY, f.cutWidth, f.cutHeight);
    }
    return frame;
  }

  /**
   * 크리스마스 동안 바깥 맵이고 설정이 켜져 있으면 눈을 흘린다. 2026-12-06 사용자 "모험을 제외한 모든맵에서 지금처럼 눈이 내리고"로
   * 시작마을·작업장 넷에서 모든 맵으로 넓혔다가, 같은 날 "건물안은 눈이 안와야한다"로 지붕 있는 맵(maps.ts INDOOR)을 다시 뺐다.
   * 바깥 계단·옥상·발코니·캠프파이어·던전·전쟁터는 내린다. 눈은 화면에 붙은 그림 한두 장이라 맵 크기와 상관없다.
   * 그림에 눈을 얹는 것(SNOW_MAPS, capSnow)과 바닥 눈 얼룩(SNOW_GROUND_MAPS)은 시작마을·작업장 그대로다.
   */
  syncSnow() {
    // 먹구름 바다 위에는 눈 대신 비나 꽃잎이 날린다(galeSky.ts). 잔잔한 별 바다에는 아무것도 내리지 않는다.
    const outland = isHillMap(this.mapId) ? hillMap(this.mapId).outland : undefined;
    const wet = outland?.gale !== undefined || outland?.still !== undefined || outland?.deep !== undefined || outland?.dune !== undefined;
    const falling = !wet && !isBetweenMap(this.mapId) && (DEEP_SNOW_MAPS.has(this.mapId) || (SNOW && !isAdventure(this.mapId) && !isIndoor(this.mapId)));
    if (falling && snowOn()) this.snow.show(DEEP_SNOW_MAPS.has(this.mapId) ? DEEP_SNOW_FLAKE : undefined);
    else this.snow.hide();
  }

  /**
   * F키로 트리(2026-12-04 사용자 "F키로 상호작용으로 트리가 선택이 되어야 한다"): 트리 둘레 3칸 안에서 누르면 누를 때와 같다
   * (트리를 보고 있거나 꾸미기 칸에 있으면 바로 창, 아니면 가까운 꾸미기 칸으로 걸어가 창). 통나무 옆이면서 트리를 보고 있지 않으면 앉기에 넘긴다.
   */
  private treeKey() {
    const near = this.treeNear();
    if (near === 'facing') this.openTree();
    else if (near) this.goTree();
    return near !== null;
  }

  /** F가 트리에 닿는지: 트리를 보고 붙어 있으면 'facing', 3칸 안이면 'near' */
  private treeNear(): 'facing' | 'near' | null {
    if (!XMAS || this.mapId !== DEFAULT_MAP || !this.xmasTree || this.seated || this.me.moving) return null;
    const { x, y } = this.me.tile;
    const { x: tx, y: ty, w, d } = XMAS_TREE;
    const inTree = (gx: number, gy: number) => gx >= tx && gx < tx + w && gy >= ty && gy < ty + d;
    const far = Math.max(tx - x, x - (tx + w - 1), 0, ty - y, y - (ty + d - 1));
    if (far > 3) return null;
    const face = this.me.gridFacing;
    const facingTree = far <= 1 && inTree(x + face.dx, y + face.dy);
    if (!facingTree && !XMAS_STAND.some((t) => t.x === x && t.y === y)) {
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && propSeatAt(this.mapId, x + dx, y + dy)) return null;
    }
    return facingTree ? 'facing' : 'near';
  }

  /** 트리를 누름: 트리 앞 칸에 있으면 바로, 아니면 가까운 앞 칸까지 걸어가서 꾸미기 창 */
  private goTree() {
    const me = this.me.tile;
    if (XMAS_STAND.some((t) => t.x === me.x && t.y === me.y)) {
      this.openTree();
      return;
    }
    const stand = [...XMAS_STAND].sort((a, b) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y))[0];
    if (this.seated) this.standUp();
    this.clearRoute();
    this.walkTo(stand);
    this.treeGoal = true;
  }

  private openTree() {
    const root = document.getElementById('hud');
    if (!root || !this.xmasTree) return;
    markPressed('plains:tree');
    openTreeWindow(root, this.xmasTree);
  }

  /** F로 우편함, 부재 중 친구, 다른 사람의 창을 연다(누를 때와 같은 창, 2026-12-27). 열었으면 true */
  private personKey(facing: boolean) {
    const near = this.personNear(facing);
    near?.open();
    return near !== undefined;
  }

  /**
   * F가 닿는 우편함, 부재 중 친구, 다른 사람(맞닿은 칸). facing이면 바라보는 칸만 보고 트리보다 먼저다(광장 자리가 모두 트리 둘레라 그러지 않으면 F가 닿지 않는다).
   * 아니면 맨 뒤 차례이고, 작업장에서 손 닿는 자원이 있거나 일하는 중이면 일이 먼저다. 내 펫과 데리고 다니는 사람은 늘 곁에 있어 보지 않는다(제가 정한 것).
   */
  private personNear(facing: boolean): { hint: string; open: () => void } | undefined {
    if (this.seated || this.me.moving || isAdventure(this.mapId)) return undefined;
    if (!facing && (this.workStartedAt !== null || (MAPS[this.mapId].work && this.world.spotNear(this.me.tile)))) return undefined;
    const me = this.me.tile;
    const face = this.me.gridFacing;
    const tiles = facing ? [{ x: me.x + face.dx, y: me.y + face.dy }] : this.tilesInReach();
    for (const tile of tiles) {
      if (this.mapId === DEFAULT_MAP && tile.x === VILLAGE_MAILBOX.x && tile.y === VILLAGE_MAILBOX.y) return { hint: '우편함 열기', open: () => this.onMailbox?.() };
      // 이야기로 가는 길에는 옆 사람 보기보다 가던 길이 먼저다. 사람은 눌러서 본다
      if (this.trail?.task) continue;
      const friend = this.away.friendOn(tile);
      if (friend) {
        if (facing && this.plays.atTripGate()) return undefined;
        const { id, nickname, title, seenAt } = friend;
        return { hint: `보기 · ${nickname}`, open: () => this.onPersonCard?.({ id, nickname, title, seenAt }) };
      }
      // 접속한 다른 사람은 무기를 들지 않았을 때만(clickFriend와 같다)
      if (this.inventory.selectedArm) continue;
      for (const [id, avatar] of this.others) {
        if (avatar.tile.x !== tile.x || avatar.tile.y !== tile.y || !avatar.sprite.visible) continue;
        if (facing && this.plays.atTripGate()) return undefined;
        const nickname = this.tags.nameOf(id);
        if (nickname) return { hint: `보기 · ${nickname}`, open: () => this.onPersonCard?.({ id, nickname, title: null, seenAt: null }) };
      }
    }
    return undefined;
  }

  /** F 안내(nextUse): 손 닿는 자원에서 할 일의 이름. 일하는 중에는 알리지 않는다. */
  private workHint(): string | undefined {
    if (!MAPS[this.mapId].work || this.workStartedAt !== null || !this.world.spotNear(this.me.tile)) return undefined;
    return WORK_HINTS[this.mapId] ?? '채집하기';
  }

  /** 우편함, 부재 중 친구, 다른 사람을 누름. 펫·NPC 다음, 블록 놓기 전이다. */
  private clickFriend(wx?: number, wy?: number) {
    if (!this.canAct) return false;
    const at = wx === undefined || wy === undefined ? this.pointerWorld() : { x: wx, y: wy };
    if (this.xmasTreeAt && onTree(at.x - this.xmasTreeAt.x, at.y - this.xmasTreeAt.y)) {
      this.goTree();
      return true;
    }
    if (this.away.mailboxAt(at.x, at.y)) {
      this.onMailbox?.();
      return true;
    }
    // 걷는 동안 곁을 따라오는 사람 위를 누른 것은 길을 누른 것으로 본다(휴대폰에서 걸음이 막히지 않게)
    if (this.myMate.note && !this.trip?.mate && !(wx !== undefined && this.me.moving) && this.mates.hit(this.session.profile.id, at.x, at.y)) {
      void this.openMate();
      return true;
    }
    // 평원의 동료 둘은 눌러도 아무 일이 없다(뒤에 선 동료를 눌렀다가 길 끝으로 걸어 나가지 않게). 갈림길의 쉼터에서는 앉은 동료에게 말을 건다.
    const crew = this.trip?.mate && !(wx !== undefined && this.me.moving) ? this.mates.hitMine(this.session.profile.id, at.x, at.y) : null;
    if (crew) {
      // 작은 맵에서는 동료에 가린 상자나 짐도 손가락으로 쓸 수 있게, 할 말이 없는 동료면 그 자리에 있는 것을 쓴다.
      if (isRunMap(this.mapId) && !this.plays.use(`run-seat-${crew.note.id}`) && wx !== undefined) {
        const { gx, gy } = this.groundAtPoint(at.x, at.y);
        this.plays.tap({ x: Math.floor(gx), y: Math.floor(gy) }, at.x, at.y);
      }
      return true;
    }
    if (this.clickOtherMate(at)) return true;
    const friend: AwayFriend | null = this.away.friendAt(at.x, at.y);
    if (friend) {
      this.onPersonCard?.({ id: friend.id, nickname: friend.nickname, title: friend.title, seenAt: friend.seenAt });
      return true;
    }
    // 접속한 다른 사람은 무기를 들지 않았을 때만(들고 있으면 누를 때 쏜다)
    if (this.inventory.selectedArm) return false;
    for (const [id, avatar] of this.others) {
      if (!avatar.sprite.visible || !avatar.sprite.getBounds().contains(at.x, at.y)) continue;
      const nickname = this.tags.nameOf(id);
      if (!nickname) continue;
      this.onPersonCard?.({ id, nickname, title: null, seenAt: null });
      return true;
    }
    return false;
  }

  // ───────── 남의 펫(2026-11-30 ③, 사용자 "다른사람의 펫에도 상호작용을 할 수 있도록한다." → "돌보기 그대로, 친밀도만 빼고") ─────────

  /** 남의 펫을 누름(주인 id) */
  onOtherPetClick: ((owner: string) => void) | null = null;
  /** 맵이 바뀌어 남의 펫이 모두 사라짐(돌보기 창을 닫음) */
  onOtherPetGone: (() => void) | null = null;
  /** 남이 내 펫을 돌봤다(main.ts가 값을 다시 읽는다) */
  onMyPetCared: ((act: PetAct) => void) | null = null;

  /** 남의 펫 돌보기가 되는 때: 쓰러지거나 맵을 옮기는 중·모험 전투 중이 아님(내 펫 창과 같은 조건에서 내 펫만 뺌) */
  get canCareOtherPet() {
    return !!this.me && !this.traveling && !this.down && !this.advBusy;
  }

  /** 지금 이 맵에 보이는 그 사람의 펫(돌보기 창이 1초마다 봄). 없으면 null */
  otherPet(owner: string): { kind: PetKind; mood: SentMood | null; name: string | null; nickname: string; asleep: boolean } | null {
    const avatar = this.others.get(owner);
    const pet = avatar?.pet;
    if (!avatar || !pet) return null;
    return { kind: pet.kind, mood: pet.currentMood, name: avatar.petName, nickname: this.tags.nameOf(owner) ?? '', asleep: pet.asleep };
  }

  /** 남의 펫 돌보기 동작(내 화면, 하트 없음: 친밀도가 오르지 않음) */
  playOtherPetCare(owner: string, kind: 'pat' | 'praise' | 'feed' | 'shake' | 'shakeOnly' | 'play') {
    this.others.get(owner)?.pet?.playCare(kind, false);
  }

  /** 남의 펫 머리 위 말풍선(돌보기 답). 내가 돌보거나 말을 건 펫의 답이라 채팅 [펫] 탭에도 적는다(남의 펫 혼잣말은 적지 않음). */
  otherPetReply(owner: string, line: string) {
    const avatar = this.others.get(owner);
    if (avatar?.pet) this.onPetLine?.(petNameOf(avatar.pet.kind, avatar.petName), line);
    this.otherPetSay(owner, false, line);
  }

  /** 펫이 한 말(채팅 [펫] 탭, main.ts가 잇는다): 펫 이름(없으면 종류 이름)과 말 */
  onPetLine: ((name: string, text: string) => void) | null = null;

  /** 남의 펫을 돌봤다고 같은 맵에 알린다(서버가 받아 준 뒤) */
  sendPetCare(owner: string, act: PetAct) {
    this.session.sendPetCare(owner, act);
  }

  /** 같은 맵 사람이 남의 펫을 돌봤다: 그 펫의 돌보기 동작(하트 없음). 내 펫이면 값을 다시 읽는다. */
  onPetCare(_id: string, owner: string, act: PetAct) {
    // 말 걸기는 주인이 할 때처럼 동작이 없다.
    const pet = owner === this.session.profile.id ? (this.farewelling ? null : this.me?.pet) : this.others.get(owner)?.pet;
    if (act !== 'talk') pet?.playCare(act, false);
    if (owner === this.session.profile.id) this.onMyPetCared?.(act);
  }

  /**
   * 10분 틱에 보낼 펫 활동(기획 5.2): 걸은 칸(맞닿은 칸으로 옮길 때마다 1), 앉거나 누운 시간, 그 가운데 캠프파이어 통나무·의자에 앉은 시간.
   * 쉬는 동안은 화면의 기운이 +20/시간으로 찬다. 매 프레임 내 칸을 견주는 것뿐이다.
   */
  private trackPetActivity(delta: number) {
    const care = this.petCare;
    if (!care?.kind || !this.me) return;
    const tile = this.me.tile;
    const last = this.petLastTile;
    if (last !== tile) {
      const d = last ? Math.max(Math.abs(last.x - tile.x), Math.abs(last.y - tile.y)) : 0;
      if (!this.traveling && !this.seated && d >= 1 && d <= 2) care.walked++;
      this.petLastTile = tile;
    }
    const seat = this.seated;
    care.setResting(!!seat);
    if (seat) care.addRest(delta, campSeatAt(this.mapId, seat.seat.x, seat.seat.y));
  }
}

/**
 * 정보 칸에 보일 판 값: 판 레벨 L에 닿는 경험치는 50·L·(L − 1)이라(서버 adventure_battle, adventureRules.levelFromExp)
 * 다음 판 레벨까지는 100·L이다. 큰 수라 BigInt로 센다. HP는 판 스텟 HP(전투마다 다 차서 늘 가득).
 */
function runStatus(level: string, exp: string, hp: number): RunStatus {
  let L = 1n;
  let E = 0n;
  try {
    L = BigInt(level);
    E = BigInt(exp);
  } catch {
    // 글자가 이상하면 1, 0으로 둔다.
  }
  if (L < 1n) L = 1n;
  const need = 100n * L;
  let cur = E - 50n * L * (L - 1n);
  if (cur < 0n) cur = 0n;
  if (cur > need) cur = need;
  return {
    level,
    exp: bigText(cur.toString()),
    need: bigText(need.toString()),
    ratio: Number((cur * 1000n) / need) / 1000,
    hp: bigText(Math.round(hp)),
  };
}
