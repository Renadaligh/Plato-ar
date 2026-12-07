import { Fragment, createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode, type SVGProps } from 'react';
import { shrinkImage } from '../data/shrinkImage';
import { GENRE_KEYS, emptyDetails, fullDetails, genreLabel, isVideoFile, mergeGames, youtubeId, type AdminGame, type GameDetails, type GameRow } from '../data/games';
import { useGames } from '../hooks/useGames';
import type { NewsItem, NewsTag } from '../data/news';
import { statusOf, type Tournament } from '../data/tournaments';
import { reshuffle, canPlace, setPlace, canThird, setThird, MAX_PLAYERS, MAX_RR, playersRev, isLeague, champion, setOrg, generate, addPlayers, removePlayer, setBench, setAuto, nameKey, draftBracket, hasResults, isDraft, shuffled, swapSeats, swapPlayers, renamePlayer, dupNames, hasName, resolve, type BFormat, type BMatch, type Bracket, type BInfo } from '../data/bracket';
import BracketView from './BracketView';
import FormatOpts, { buildBracket, fmtInit, hasOpts, loOf, toOpts } from './FormatOpts';
import StartPicker from './StartPicker';
import InfoFields, { defaultStart } from './InfoFields';
import NewRegOpts, { regInit, defaultClose, type RegOpts } from './NewRegOpts';
import RegFormEditor from './RegFormEditor';
import { useMedia } from '../hooks/useMedia';
import BracketHeadCard from './BracketHeadCard';
import { clearSectionNav, setSectionNav, useSectionNav } from '../data/sectionNav';
import BracketActions from './BracketActions';
import { AddPlayerBar, RegistrantsPanel, autoAddNew, commitAutoAdds, regName, type RegRow } from './AddPlayers';
import JoinPanel from './JoinPanel';
import { siteUrl, noProto } from '../hooks/nav';
import Fold, { FlatFold } from './Fold';
import RegCleanup from './RegCleanup';
import WinnerCard from './WinnerCard';
import ServersTab from './ServersTab';
import { useBracketHistory } from '../hooks/useBracketHistory';
import { useI18n } from '../i18n/I18nProvider';
import { joinPath, viewPath } from '../data/links';
import { api } from '../services/api';
import { ArrowIcon, TrophyIcon } from './icons';
import LanguageSwitcher from './LanguageSwitcher';

/** Dashboard (#/admin): its own full-screen app (no site header/footer). Follows the site language (AR/EN) and theme. */
type Adm<T> = T & { published?: boolean };
type Reg = { rname?: string; qa?: { q: string; a: string }[]; id: number; tournament_id: string; tournament_name: string; mode: string; plato_id: string; team_name: string; members: string; lang: string; created_at: string };
type Tab = 'overview' | 'news' | 'tournaments' | 'shared' | 'games' | 'regs' | 'servers' | 'admins' | 'members' | 'log';
type Perms = Partial<Record<'news' | 'tournaments' | 'games' | 'regs', string[]>>; // 'servers' editors are separate (servers_editors), not an admin perm
type Me = { username: string; role: 'owner' | 'admin'; perms: Perms; mustChange: boolean; recovery?: boolean };

const KEY = 'elite-admin-key';
const ME = 'elite-admin-me';
const BASE = import.meta.env.BASE_URL;
const TAG_AR: Record<NewsTag, string> = { update: 'تحديث', tournament: 'بطولة', community: 'مجتمع', event: 'فعالية' };

const EN: Record<string, string> = {
  'تعذّر حفظ الاسم': 'Could not save the name',
  'إعدادات الأدمن': 'Admin settings', 'رجوع إلى البطولات': 'Back to tournaments', 'اسم البطولة بالإنجليزي': 'Tournament name in English', 'الجائزة بالإنجليزي': 'Prize in English', 'نص النظام (عربي)': 'Format text (Arabic)', 'نص النظام (إنجليزي)': 'Format text (English)', 'تم إنشاء البطولة، لكن تعذّر حفظ بعض الإعدادات. راجعها داخل البطولة': 'Tournament created, but some settings could not be saved. Check them inside the tournament', 'اختر اللعبة': 'Choose a game', 'حدد تاريخ ووقت البداية': 'Choose the start date and time', 'جاري الإنشاء…': 'Creating…', 'إنشاء البطولة': 'Create tournament',
  'توجد أسماء مكررة، عدّلها أولاً': 'Some names are repeated, fix them first', 'هذا الاسم مستخدم عند لاعب آخر': 'This name is already used by another player',
  'الوضع الداكن': 'Dark mode', 'الوضع الفاتح': 'Light mode',
 'لمحة عن اللعبة': 'About the game', 'فقرة': 'Paragraph', 'عنوان الفقرة (اختياري)': 'Paragraph title (optional)', 'عنوان للفقرة (اختياري)': 'Add a title (optional)', 'اكتب نص الفقرة هنا…': 'Write the paragraph here…', 'إضافة فقرة': 'Add paragraph', 'الصور': 'Images', 'رفع صور': 'Upload images', 'من الجهاز': 'From device', 'الفيديوهات': 'Videos', 'رفع فيديو': 'Upload video', 'عنوان (اختياري)': 'Title (optional)', 'إضافة رابط': 'Add link', 'الحد الأقصى للفيديو المرفوع 50 ميجا. للفيديوهات الأطول استخدم رابط يوتيوب.': 'Uploaded videos are limited to 50 MB. For longer videos use a YouTube link.', 'الفيديو أكبر من 50 ميجا. استخدم رابط يوتيوب.': 'The video is larger than 50 MB. Use a YouTube link.', 'الصيغ المدعومة: MP4 و WebM': 'Supported formats: MP4 and WebM', 'فشل رفع الفيديو': 'Video upload failed', 'تم رفع الفيديو بنجاح': 'Video uploaded', 'رابط يوتيوب غير صحيح': 'Invalid YouTube link', 'عربي': 'Arabic', 'تحسين الصور القديمة': 'Optimize old images', 'يصغّر صور PNG وJPG الثقيلة التي رُفعت سابقاً (تبقى بالرابط نفسه، وتُحفظ نسخة من الأصل). هذا يسرّع الموقع كثيراً.': 'Shrinks heavy PNG/JPG pictures uploaded earlier (same address; a copy of the original is kept). This makes the site much faster.', 'تعذّر فحص الصور': 'Could not scan the images', 'انتهى تصغير الصور': 'Images shrunk', 'عدد الصور': 'Images', 'الحجم الكلي': 'Total size', 'صور ثقيلة': 'Heavy images', 'وفّرنا': 'Saved', 'تعذّر': 'Failed', 'جارٍ الفحص…': 'Scanning…', 'فحص الصور': 'Scan images', 'جارٍ التصغير… لا تغلق الصفحة': 'Shrinking… keep this page open', 'تصغير الصور الثقيلة': 'Shrink heavy images', 

  'تحديث': 'Update', 'بطولة': 'Tournament', 'مجتمع': 'Community', 'فعالية': 'Event',
  'لوحة التحكم': 'Dashboard', 'مرحبًا بك': 'Welcome back', 'أدخل كلمة السر للمتابعة': 'Enter the password to continue',
  'كلمة السر': 'Password', 'دخول': 'Sign in', 'جارٍ الدخول…': 'Signing in…', 'كلمة السر غير صحيحة': 'Wrong password',
  'تعذّر الاتصال بالخادم': 'Could not reach the server', 'العودة للموقع': 'Back to the site', 'إظهار': 'Show', 'إخفاء': 'Hide',
  'نظرة عامة': 'Overview', 'الأخبار': 'News', 'البطولات': 'Tournaments', 'التسجيلات': 'Registrations', 'تسجيل خروج': 'Sign out',
  'ملخص سريع لكل شيء في الموقع': 'A quick look at everything on the site', 'إجمالي حسابات الموقع': 'Total site accounts', 'الحسابات المسجلة في الموقع': 'Accounts registered on the site', 'أخبار منشورة': 'Published news', 'من أصل': 'of',
  'الزيارات': 'Visits', 'مشاهدات الصفحات': 'Page views', 'آخر 14 يوم': 'Last 14 days', 'اليوم': 'Today', 'آخر 7 أيام': 'Last 7 days', 'إجمالي البطولات': 'Total tournaments', 'المسجلون في كل البطولات': 'Registered in all tournaments', 'تسجيلات يومية': 'Registrations per day', 'زيارات يومية': 'Visits per day', 'العدّاد يحتاج جدول page_views في قاعدة البيانات (انظر schema.sql).': 'The counter needs the page_views table in the database (see schema.sql).', 'زيارة = جلسة تصفح، ومشاهدة = صفحة مفتوحة': 'A visit is one browsing session; a view is one page opened', 'بطولات قادمة': 'Upcoming tournaments', 'مباشرة الآن': 'live now', 'إجمالي التسجيلات': 'Total registrations', 'آخر 24 ساعة': 'last 24 hours',
  'أحدث التسجيلات': 'Latest registrations', 'إجراءات سريعة': 'Quick actions', 'لا توجد تسجيلات بعد.': 'No registrations yet.',
  '+ خبر جديد': '+ New news item', '+ بطولة جديدة': '+ New tournament', 'عرض كل التسجيلات': 'View all registrations',
  'أضف وعدّل أخبار الموقع': 'Add and edit site news', 'أضف وعدّل البطولات وعدد المقاعد': 'Add and edit tournaments and slots',
  'من سجّل في كل بطولة': 'Who signed up for each tournament',
  'تعذّر تحميل الأخبار': 'Could not load news', 'تم الحفظ': 'Saved', 'تحقق من التاريخ والعنوان': 'Check the date and title',
  'حذف هذا الخبر؟': 'Delete this news item?', 'خبر جديد': 'New news item', 'تعديل الخبر': 'Edit news item',
  'العنوان (عربي)': 'Title (Arabic)', 'الملخص (عربي)': 'Summary (Arabic)', 'التاريخ': 'Date', 'التصنيف': 'Category',
  'رابط الصورة (اختياري)': 'Image link (optional)', 'https://… أو /images/x.jpg': 'https://… or /images/x.jpg',
  'رابط الخبر (اختياري)': 'Story link (optional)', 'منشور (يظهر في الموقع)': 'Published (visible on the site)',
  'حفظ': 'Save', 'إلغاء': 'Cancel', 'مسودة': 'Draft', 'منشور': 'Published', 'تعديل': 'Edit', 'حذف': 'Delete', 'لا توجد أخبار بعد.': 'No news yet.',
  'تعذّر تحميل البطولات': 'Could not load tournaments', 'تحقق من الاسم وتاريخ البداية': 'Check the name and start date',
  'إدارة المسجلين': 'Manage participants', 'القرعة': 'Bracket', 'إعادة البناء': 'Rebuild', 'حذف هذه اللعبة من الموقع؟ يمكنك استعادتها من زر الاستعادة': 'Delete this game from the site? You can restore it with the restore button', 'تمت الاستعادة': 'Restored', 'تعذّر حفظ الترتيب': 'Could not save the order', 'ألعاب محذوفة': 'Deleted games', 'استعادة الألعاب المحذوفة': 'Restore deleted games', 'لتغيير الترتيب امسح البحث واختر كل الأنواع': 'To reorder, clear the search and choose all genres', 'اسحب لتغيير الترتيب': 'Drag to reorder', 'تحريك للأعلى': 'Move up', 'تحريك للأسفل': 'Move down', 'انتهت مهلة الرفع، الاتصال بطيء. حاول مرة أخرى': 'Upload timed out, the connection is slow. Try again', 'تحديد كالمباراة الحالية': 'Mark as current match', 'إلغاء "المباراة الحالية"': 'Unmark current match', 'تعديل أسماء اللاعبين': 'Edit player names', 'إعادة البناء تمسح النتائج الحالية. متأكد؟': 'Rebuilding clears the current results. Sure?', 'تغيير الاسم يحافظ على النتائج. لإضافة لاعب أو حذفه أو تغيير النظام:': 'Renaming keeps the results. To add/remove a player or change the format:', 'تعديل القائمة وإعادة البناء': 'Edit list & rebuild', 'قرعة محفوظة': 'Bracket saved', 'المسجّلون': 'Registered', 'نصوص التسجيل': 'Registration texts', 'تظهر في بطاقة التسجيل بالموقع وفي صفحة رابط التسجيل. اكتب نسخة لكل لغة (إذا كتبت واحدة تظهر للغتين).': 'Shown on the site registration card and on the registration link page. Write one version per language (if you write only one it shows for both).', 'وصف التسجيل (عربي)': 'Registration description (Arabic)', 'وصف التسجيل (إنجليزي)': 'Registration description (English)', 'رسالة بعد التسجيل (عربي)': 'Message after registering (Arabic)', 'رسالة بعد التسجيل (إنجليزي)': 'Message after registering (English)', 'تتحول الروابط في الرسالة إلى روابط قابلة للنقر تلقائياً. إن تُركت فارغة تظهر الرسالة الافتراضية': 'Links in the message become clickable. Empty = the default message', 'رابط العرض': 'View link', 'صفحة عامة تعرض الشجرة للجميع، تتحدث مع كل تعديل': 'A public page showing the bracket to everyone, updated with every change', 'تم نسخ الرابط': 'Link copied', 'نسخ': 'Copy', 'إزالة لاعب بعد بدء المباريات تمسح النتائج الحالية (ويمكنك التراجع). هل أنت متأكد؟': 'Removing a player after matches started clears the current results (Undo brings them back). Sure?', 'إدارة القرعة والبث': 'Bracket & stream', 'نظام القرعة': 'Bracket format', 'دوري (كل لاعب ضد الكل)': 'Round robin', 'سويسري': 'Swiss', 'مجموعات ثم إقصائيات': 'Groups then knockout', 'لوحة صدارة (الكل ضد الكل)': 'Leaderboard (free-for-all)', 'اكتب الأرقام في كل جولة والترتيب يتحدث تلقائياً': 'Type the numbers of each round, the ranking updates automatically', 'نقاط الفوز': 'Win points', 'نقاط التعادل': 'Draw points', 'نقاط الخسارة': 'Loss points', 'عدد الجولات (فارغ = تلقائي)': 'Rounds (empty = auto)', 'دوري مزدوج (ذهاب وإياب)': 'Double round robin (home & away)', 'اكتب النتيجة في كل مباراة والترتيب يتحدث تلقائياً': 'Type the score of each match, standings update automatically', 'خروج المغلوب (فردي)': 'Single elimination', 'خروج مزدوج': 'Double elimination',
  'اللاعبون (اسم في كل سطر، الأعلى = الأقوى)': 'Players (one per line, top = strongest seed)', 'قرعة عشوائية للاعبين': 'Random draw for players', 'إنشاء القرعة': 'Create bracket',
  'أدخل لاعبَين على الأقل': 'Enter at least 2 players', 'اضغط على اسم الفائز في كل مباراة': 'Click the winner of each match', 'نتيجة المباراة (اختياري)': 'Match score (optional)',
  'تراجع (إلغاء الفائز)': 'Undo winner', 'حفظ القرعة': 'Save bracket', 'تم حفظ القرعة': 'Bracket saved', 'حذف القرعة': 'Delete bracket', 'حذف القرعة وإعادة البدء؟': 'Delete the bracket and start over?',
  'لم تُحفظ التعديلات بعد': 'Unsaved changes', 'البث المباشر': 'Live stream', 'رابط البث (Twitch / YouTube / Kick)': 'Stream link (Twitch / YouTube / Kick)', 'تشغيل البث للزوار': 'Show the stream to visitors',
  'إيقافه = لا شيء يظهر للزوار': 'Off = nothing is shown to visitors', 'الفائز بالبطولة': 'Tournament champion', 'أقصى عدد لاعبين': 'Max players', 'اللاعبون': 'Players',
  'حذف هذه البطولة؟': 'Delete this tournament?', 'بطولة جديدة': 'New tournament', 'تعديل البطولة': 'Edit tournament',
  'اسم البطولة': 'Tournament name', 'اللعبة': 'Game', 'النوع': 'Type', 'فردي (Plato ID)': 'Solo (Plato ID)',
  'فرق (اسم الفريق + القائد + الأعضاء)': 'Teams (team name + captain + members)', 'النظام': 'Format', 'فردي · أسرع لفة': 'Solo · Fastest lap',
  'الجائزة': 'Prize', '5,000 ريال': '5,000 SAR', 'تاريخ بداية البطولة': 'Tournament start date', 
  'العدد الأقصى': 'Max slots', 'تحديد عدد المقاعد': 'Limit the seats', 'إضافة لاعبين بعد بدء المباريات تمسح النتائج الحالية (ويمكنك التراجع). هل أنت متأكد؟': 'Adding players after matches started clears the current results (Undo brings them back). Sure?', 'تحديث الصفحة': 'Refresh', 'الكل': 'All', 'بطولات Plato AR': 'Plato AR tournaments', 'بطولات المستخدمين': 'Community tournaments', 'غير محدود': 'Unlimited', 'قيد المراجعة': 'Under review', 'مرفوضة': 'Rejected', 'مقبولة': 'Approved', 'قبول': 'Approve', 'رفض': 'Reject', 'سبب الرفض (يظهر لصاحب البطولة)': 'Reason for rejection (the owner sees it)', 'تأكيد الرفض': 'Confirm rejection', 'طلبات بطولات المستخدمين بانتظار مراجعتك': 'Community tournaments waiting for your review', 'فتح القرعة': 'Open bracket', 'اكتب سبب الرفض': 'Write the reason', 'تمت المراجعة': 'Review saved', 'المسجّلين حالياً (يزيد تلقائياً مع كل تسجيل)': 'Registered now (auto-increments on each sign-up)',
  'رابط تسجيل خارجي (اختياري، يلغي نموذج الموقع)': 'External registration link (optional, replaces the site form)',
  'الفائز (بعد الانتهاء)': 'Winner (after it ends)', 'صورة الفائز (طولية 9:16، اختياري)': 'Winner portrait (tall 9:16, optional)', 'أو الصق رابط': 'or paste a link', 'اختر صورة من جهازك': 'Choose from your device', 'جارٍ الرفع…': 'Uploading…', 'فشل رفع الصورة': 'Image upload failed', 'التخزين غير مفعّل بعد (R2)': 'Storage is not enabled yet (R2)', 'إزالة': 'Remove', 'منشورة (تظهر في الموقع)': 'Published (visible on the site)',
  'لا توجد بطولات بعد.': 'No tournaments yet.', 'مباشرة': 'Live', 'قادمة': 'Upcoming', 'منتهية': 'Completed',
  'تعذّر تحميل التسجيلات': 'Could not load registrations', 'البطولة': 'Tournament', 'الأعضاء': 'Members',
  'حذف هذا التسجيل؟': 'Delete this registration?', 'كل البطولات': 'All tournaments', 'تصدير CSV': 'Export CSV',
  'الفريق': 'Team', 'المقاعد': 'Slots', 'ابحث…': 'Search…',
  'تم التحديث بنجاح': 'Updated successfully', 'تمت الإضافة بنجاح': 'Added successfully', 'تم الحذف بنجاح': 'Deleted successfully', 'تعذّر تنفيذ العملية': 'Action failed',
  'تم إظهار اللعبة في الموقع': 'Game is now shown on the site', 'تم إخفاء اللعبة من الموقع': 'Game is now hidden from the site', 'تم رفع الصورة بنجاح': 'Image uploaded successfully', 'القائمة': 'Menu',
  'كل الأنواع': 'All genres', 'لا توجد ألعاب مطابقة': 'No matching games',
  'أسماء أعضاء الفريق الفائز (اسم في كل سطر)': 'Winning team members (one name per line)', 'أسماء أعضاء الفريق الفائز إجبارية': 'The winning team members\' names are required',
  'الألعاب': 'Games', 'أضف وعدّل صور وأسماء الألعاب': 'Add games and edit their names and images', '+ لعبة جديدة': '+ New game', 'بطاقة البطولة': 'Tournament card', 'البطاقة الكبيرة': 'Featured card', 'اسحب الصورة لاختيار الجزء الظاهر في البطاقة': 'Drag the picture to choose which part shows on the card', 'إعادة للوسط': 'Reset to center', 'لمحة عن اللعبة (حتى نصّين)': 'About the game (up to 2 texts)', 'مقاطع وفيديوهات (حتى 4 من يوتيوب)': 'Clips & videos (up to 4 from YouTube)', 'صور من اللعبة (حتى 4)': 'Game images (up to 4)', 'العنوان': 'Title', 'النص': 'Text', 'رابط المقطع': 'Video link', 'صورة': 'Image', 'للبطولات فقط': 'Tournaments only', 'تظهر في': 'Shown in', 'الموقع والبطولات': 'Site & tournaments', 'البطولات فقط': 'Tournaments only', 'لعبة جديدة': 'New game', 'تعديل اللعبة': 'Edit game',
  'اسم اللعبة': 'Game name', 'الوصف القصير': 'Short description', 'التصنيف (نوع اللعبة)': 'Genre', 'صورة اللعبة': 'Game image', 'أركيد': 'Arcade', 'ألعاب لوحية': 'Board', 'ألعاب ورق': 'Card', 'اجتماعية': 'Social', 'رياضة': 'Sports', 'كلمات': 'Word',
  'مخفية': 'Hidden', 'مضافة': 'Custom', 'مخصّصة': 'Edited', 'إخفاء من الموقع': 'Hide from the site', 'إظهار في الموقع': 'Show on the site', 'تعذّر تحميل الألعاب': 'Could not load games', 'حذف هذه اللعبة؟': 'Delete this game?',
  'اترك أي حقل فارغاً ليرجع للافتراضي': 'Leave any field empty to restore its default', 'تحقق من اسم اللعبة': 'Check the game name', 'الفئة': 'Tier', 'عادية': 'Regular', 'بطولة كبرى (Major) — تظهر عليها شارة': 'Major tournament — shows a badge',
};

Object.assign(EN, {
  'مباراة المركز الثالث': '3rd place match',
  'يظهر في الموقع بعد تحديد الفائز': 'Shown on the site once a winner is set',
  'تاريخ نهاية البطولة': 'Tournament end date',"ليس لديك صلاحية لهذا الإجراء": "You do not have permission for this action", "اسم المستخدم": "Username", "كلمة المرور": "Password", "الحساب مقفل. تواصل مع المشرف الرئيسي لفتحه": "This account is locked. Contact the main admin to unlock it", "الحساب موقوف. تواصل مع المشرف الرئيسي": "This account is disabled. Contact the main admin", "انتهت صلاحية كلمة المرور المؤقتة. اطلب من المشرف الرئيسي كلمة جديدة": "The temporary password expired. Ask the main admin for a new one", "اسم المستخدم أو كلمة المرور غير صحيحة": "Wrong username or password", "محاولات متبقية": "attempts left", "يجب أن تتكون كلمة المرور من 10 أحرف على الأقل": "The password must be at least 10 characters", "كلمتا المرور غير متطابقتين": "The passwords do not match", "كلمة المرور الحالية غير صحيحة": "The current password is wrong", "اختر كلمة مختلفة عن الحالية وعن اسم المستخدم": "Choose a password different from the current one and from the username", "كلمة المرور الحالية": "Current password", "كلمة المرور الجديدة (10 أحرف على الأقل)": "New password (at least 10 characters)", "أعد كتابة كلمة المرور الجديدة": "Repeat the new password", "اختر كلمة مرور جديدة": "Choose a new password", "الحساب": "Account", "كلمة المرور الحالية مؤقتة. يجب تغييرها قبل المتابعة": "The current password is temporary. You must change it before continuing", "جارٍ الحفظ…": "Saving…", "حفظ ومتابعة": "Save and continue", "تسجيل خروج": "Sign out", "تم تغيير كلمة المرور": "Password changed", "تغيير كلمة المرور": "Change password", "الإداريين": "Admins", "أنشئ حسابات وحدد صلاحيات كل مشرف": "Create accounts and set each admin's permissions", "+ مشرف جديد": "+ New admin", "المشرف الرئيسي": "Main admin", "مشرف": "Admin", "موقوف": "Disabled", "مقفل": "Locked", "كلمة مؤقتة": "Temp password", "كل الصلاحيات": "All permissions", "آخر دخول": "Last login", "فتح الحساب": "Unlock", "الصلاحيات": "Permissions", "كلمة مرور جديدة": "New password", "إنشاء كلمة مرور مؤقتة جديدة؟ ستنتهي جلساته الحالية": "Create a new temporary password? His current sessions will end", "تفعيل": "Enable", "إيقاف": "Disable", "تم فتح الحساب": "Account unlocked", "تم تفعيل الحساب": "Account enabled", "تم إيقاف الحساب": "Account disabled", "تم حفظ الصلاحيات": "Permissions saved", "جارٍ التحميل…": "Loading…", "مشرف جديد": "New admin", "اسم المستخدم (إنجليزي، ما يتغير بعد الإنشاء)": "Username (English, cannot be changed later)", "ستُنشأ له كلمة مرور مؤقتة تظهر لك مرة واحدة، ويغيّرها عند أول دخول": "A temporary password is generated, shown to you once, and he changes it at first sign-in", "جارٍ الإنشاء…": "Creating…", "إنشاء الحساب": "Create account", "تعذّر تحميل الحسابات": "Could not load accounts", "اسم المستخدم مستخدم من قبل": "That username is taken", "تعذّر إنشاء الحساب": "Could not create the account", "تعذّر تنفيذ العملية": "Could not complete the action", "اسم المستخدم: 3 إلى 24 حرف إنجليزي صغير أو رقم أو _": "Username: 3 to 24 lowercase English letters, digits or _", "اختر صلاحية واحدة على الأقل": "Choose at least one permission", "محرر أخبار": "News editor", "منظم بطولات": "Tournament organizer", "مدير ألعاب": "Games manager", "كامل": "Full", "إضافة": "Add", "عرض": "View", "بدون صلاحيات": "No permissions", "كلمة المرور المؤقتة": "Temporary password", "سلّمها للمشرف بنفسك. تظهر مرة واحدة فقط، وصلاحيتها 7 أيام، وسيُطلب منه تغييرها عند أول دخول": "Hand it to the admin yourself. It is shown once only, valid for 7 days, and he must change it at first sign-in", "نسخ": "Copy", "تم النسخ": "Copied", "تم": "Done"});

type AdTheme = 'dark' | 'light';
/** Dashboard theme: stored on <html data-ad> while the dashboard is open so dialogs follow it too. */
function useAdTheme(): [AdTheme, () => void] {
  const [t, setT] = useState<AdTheme>(() => { try { return localStorage.getItem('elite-ad-theme') === 'light' ? 'light' : 'dark'; } catch { return 'dark'; } });
  useEffect(() => {
    document.documentElement.dataset.ad = t;
    try { localStorage.setItem('elite-ad-theme', t); } catch { /* private mode */ }
    return () => { delete document.documentElement.dataset.ad; };
  }, [t]);
  return [t, () => setT((v) => (v === 'light' ? 'dark' : 'light'))];
}
const AdCtx = createContext<{ theme: AdTheme; toggle: () => void }>({ theme: 'dark', toggle: () => undefined });
function AdThemeBtn() {
  const { theme, toggle } = useContext(AdCtx);
  const { x } = useX();
  const light = theme === 'light', label = light ? x('الوضع الداكن') : x('الوضع الفاتح');
  return (
    <button type="button" className="st-theme" aria-label={label} title={label} onClick={toggle}>
      <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        {light ? <path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5Z" /> : <><circle cx="12" cy="12" r="4" /><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4" /></>}
      </svg>
    </button>
  );
}

function useX() {
  const { lang } = useI18n();
  return { lang, x: (ar: string) => (lang === 'en' ? EN[ar] ?? ar : ar) };
}


/* ---------- Toasts (success / error notices) ---------- */
type ToastItem = { id: number; text: string; kind: 'ok' | 'err' };
type Toaster = { ok: (text: string) => void; err: (text: string) => void };
const ToastCtx = createContext<Toaster>({ ok: () => undefined, err: () => undefined });
const useToast = () => useContext(ToastCtx);
/** Error text for a failed save: the usual hint plus the server's reason, so a real problem is visible instead of guessed. */
const why = (err: unknown, base: string) => { if ((err as Error).message === '403') return 'ليس لديك صلاحية لهذا الإجراء'; const d = (err as { detail?: string }).detail; return d ? `${base} (${d})` : base; };

function ToastHost({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const seq = useRef(0);
  const api2 = useMemo<Toaster>(() => {
    const add = (kind: 'ok' | 'err') => (text: string) => {
      const id = ++seq.current;
      setItems((l) => [...l.slice(-2), { id, text, kind }]);
      window.setTimeout(() => setItems((l) => l.filter((t) => t.id !== id)), kind === 'ok' ? 3200 : 5000);
    };
    return { ok: add('ok'), err: add('err') };
  }, []);
  return (
    <ToastCtx.Provider value={api2}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-5 z-[120] flex flex-col items-center gap-2 px-4">
        {items.map((t) => (
          <div key={t.id} role={t.kind === 'err' ? 'alert' : 'status'} className="toast pointer-events-auto flex max-w-[26rem] items-center gap-3 rounded-2xl border px-4 py-3 text-[.92rem] font-semibold shadow-2xl"
            style={{ background: 'var(--dialog)', borderColor: t.kind === 'ok' ? 'rgba(39,194,122,.55)' : 'rgba(255,77,94,.55)', color: 'var(--text)' }}>
            <span aria-hidden="true" className="grid h-6 w-6 shrink-0 place-items-center rounded-full text-[.8rem] font-black text-white" style={{ background: t.kind === 'ok' ? '#27c27a' : '#ff4d5e' }}>{t.kind === 'ok' ? '✓' : '!'}</span>
            {t.text}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

const getKey = () => { try { return sessionStorage.getItem(KEY) ?? ''; } catch { return ''; } };
const getMe = (): Me | null => { try { const v = sessionStorage.getItem(ME); return v ? (JSON.parse(v) as Me) : null; } catch { return null; } };
const saveMe = (m: Me) => { try { sessionStorage.setItem(ME, JSON.stringify(m)); } catch { /* ignore */ } };
const PermCtx = createContext<(sec: string, act: string) => boolean>(() => false);
const useCan = () => useContext(PermCtx);
/** True for the dashboard's owner (the only one who adds editors to a tournament). */
const OwnerCtx = createContext(false);
const useOwner = () => useContext(OwnerCtx);

/* ---------- Tiny inline icons ---------- */
type IP = SVGProps<SVGSVGElement>;
const ic = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true as const };
const LockI = (p: IP) => <svg {...ic} {...p}><rect x="4.5" y="10.5" width="15" height="10" rx="3" /><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" /></svg>;
const EyeI = (p: IP) => <svg {...ic} {...p}><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" /><circle cx="12" cy="12" r="3" /></svg>;
const EyeOffI = (p: IP) => <svg {...ic} {...p}><path d="M4 4l16 16M9.9 5.8A9.6 9.6 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a16 16 0 0 1-3 3.8M6.2 7.6A15.7 15.7 0 0 0 2.5 12S6 18.5 12 18.5a9.4 9.4 0 0 0 3.6-.7" /></svg>;
const TrashI = (p: IP) => <svg {...ic} {...p}><path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l.8 12.2a1.5 1.5 0 0 0 1.5 1.3h6.4a1.5 1.5 0 0 0 1.5-1.3L17.5 7M10 11v6M14 11v6" /></svg>;
const PenI = (p: IP) => <svg {...ic} {...p}><path d="M4 20h4L19 9a2.1 2.1 0 0 0-4-4L4 16v4Z" /><path d="M13.5 6.5l4 4" /></svg>
const GridI = (p: IP) => <svg {...ic} {...p}><rect x="3.5" y="3.5" width="7" height="7" rx="2" /><rect x="13.5" y="3.5" width="7" height="7" rx="2" /><rect x="3.5" y="13.5" width="7" height="7" rx="2" /><rect x="13.5" y="13.5" width="7" height="7" rx="2" /></svg>;
const NewsI = (p: IP) => <svg {...ic} {...p}><path d="M5 4.5h11a2 2 0 0 1 2 2V19a1.5 1.5 0 0 0 1.5 1.5H7A2.5 2.5 0 0 1 4.5 18V5A.5.5 0 0 1 5 4.5Z" /><path d="M8 9h7M8 12.5h7M8 16h4" /></svg>;
const CupI = (p: IP) => <svg {...ic} {...p}><path d="M8 4.5h8v5a4 4 0 0 1-8 0v-5Z" /><path d="M8 6.5H5a3 3 0 0 0 3 4M16 6.5h3a3 3 0 0 1-3 4M12 13.5v3.5M8.5 20h7M10 17h4" /></svg>;
const UsersI = (p: IP) => <svg {...ic} {...p}><circle cx="9" cy="8.5" r="3.2" /><path d="M3 19.5a6 6 0 0 1 12 0M16 5.6a3.2 3.2 0 0 1 0 5.8M17.5 14.2a6 6 0 0 1 3.5 5.3" /></svg>;
const OutI = (p: IP) => <svg {...ic} {...p}><path d="M14 4.5h4.5a1.5 1.5 0 0 1 1.5 1.5v12a1.5 1.5 0 0 1-1.5 1.5H14M10 8l-4 4 4 4M6 12h10" /></svg>;
const SearchI = (p: IP) => <svg {...ic} {...p}><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4 4" /></svg>;
const XI = (p: IP) => <svg {...ic} strokeWidth={2.2} {...p}><path d="M6 6l12 12M18 6 6 18" /></svg>;

const ShieldI = (p: IP) => <svg {...ic} {...p}><path d="M12 3.5 5 6v5.5c0 4.2 2.8 7.4 7 9 4.2-1.6 7-4.8 7-9V6l-7-2.5Z" /><path d="M9 12l2.2 2.2L15 10.5" /></svg>;
const PadI = (p: IP) => <svg {...ic} {...p}><rect x="3" y="7" width="18" height="11" rx="4" /><path d="M8 10.5v4M6 12.5h4M15.5 11.5h.01M17.5 13.5h.01" /></svg>;
const GlobeI = (p: IP) => <svg {...ic} {...p}><circle cx="12" cy="12" r="8.5" /><path d="M3.5 12h17M12 3.5c2.6 2.8 2.6 12.9 0 17M12 3.5c-2.6 2.8-2.6 12.9 0 17" /></svg>;
const TAB_ICON: Record<Tab, (p: IP) => JSX.Element> = { overview: GridI, news: NewsI, tournaments: CupI, shared: CupI, games: PadI, regs: UsersI, servers: GlobeI, admins: ShieldI, members: UsersI, log: GridI };
const TAB_LABEL: Record<Tab, string> = { overview: 'نظرة عامة', news: 'الأخبار', tournaments: 'البطولات', shared: 'بطولات مشتركة معي', games: 'الألعاب', regs: 'التسجيلات', servers: 'بطولة السيرفرات', admins: 'الإداريين', members: 'الأعضاء', log: 'سجل النشاط' };

/* ---------- Shared UI ---------- */
const inp = 'w-full rounded-xl border bg-[var(--chip-bg)] px-3.5 py-2.5 text-[.92rem] outline-none transition-colors focus:border-[var(--link-on)]';
const sel = `${inp} sel`;
const selCls = sel;
const bd = { borderColor: 'var(--glass-b)', color: 'var(--text)' };
const btnP = 'inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-[.9rem] font-bold text-white transition hover:-translate-y-px disabled:opacity-60';
const gradBtn = { background: 'linear-gradient(135deg,#3d7bff,#5b5ff0)', boxShadow: '0 8px 22px -8px rgba(61,123,255,.7)' };
const btnG = 'inline-flex items-center justify-center gap-2 rounded-xl border px-3.5 py-2 text-[.85rem] font-semibold transition hover:bg-[var(--glass)]';
const ninja = { WebkitMask: `url(${BASE}brand/dice-v2.png) center / contain no-repeat`, mask: `url(${BASE}brand/dice-v2.png) center / contain no-repeat` };

/** Downscale big photos in the browser (max 1800px, WebP) before upload. GIFs and failures are sent as-is. */
async function shrink(file: File): Promise<Blob> {
  if (file.type === 'image/gif' || !file.type.startsWith('image/')) return file;
  // If resizing stalls on a phone, give up after 10 s and upload the original instead of hanging.
  return Promise.race([shrinkNow(file), new Promise<Blob>((res) => window.setTimeout(() => res(file), 10000))]);
}
async function shrinkNow(file: File): Promise<Blob> {
  try {
    const bmp = await createImageBitmap(file);
    const r = Math.min(1, 1400 / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * r); c.height = Math.round(bmp.height * r);
    c.getContext('2d')?.drawImage(bmp, 0, 0, c.width, c.height);
    const out = await new Promise<Blob | null>((res) => c.toBlob(res, 'image/webp', 0.82));
    return out && out.size < file.size ? out : file;
  } catch { return file; }
}

/** Position picker: drag the picture inside a card-shaped frame to choose which part the cards show (same in Arabic and English). */
function FocusPicker({ src, pos, onChange }: { src: string; pos: string; onChange: (p: string) => void }) {
  const { x } = useX();
  const [ratio, setRatio] = useState(16 / 9);
  const [px, py] = (pos || '50% 50%').split(' ').map((n) => parseFloat(n));
  const drag = useRef<{ x: number; y: number; px: number; py: number; w: number; h: number } | null>(null);
  const clamp = (n: number) => Math.round(Math.min(100, Math.max(0, n)));
  const frames = [
    { key: 'card', label: x('البطولة'), w: 16, h: 9 },
  ];
  function down(e: React.PointerEvent<HTMLDivElement>, w: number, h: number) {
    const r = e.currentTarget.getBoundingClientRect();
    drag.current = { x: e.clientX, y: e.clientY, px: px || 50, py: py || 50, w: r.width, h: r.height };
    e.currentTarget.setPointerCapture(e.pointerId);
    void w; void h;
  }
  function move(e: React.PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d) return;
    // object-fit: cover → the image overflows the frame on one axis only; dragging by that overflow moves the position 0→100%.
    const scale = Math.max(d.w / (ratio * 1000), d.h / 1000);
    const ow = ratio * 1000 * scale - d.w, oh = 1000 * scale - d.h;
    const nx = ow > 1 ? d.px - ((e.clientX - d.x) / ow) * 100 : d.px;
    const ny = oh > 1 ? d.py - ((e.clientY - d.y) / oh) * 100 : d.py;
    onChange(`${clamp(nx)}% ${clamp(ny)}%`);
  }
  return (
    <div className="flex flex-col gap-2 text-[.82rem] font-semibold" style={{ color: 'var(--muted)' }}>
      <span>{x('اسحب الصورة لاختيار الجزء الظاهر في البطاقة')}</span>
      <div className="flex flex-wrap items-end gap-4">
        {frames.map((f) => (
          <div key={f.key} className="flex flex-col gap-1">
            <div
              dir="ltr" onPointerDown={(e) => down(e, f.w, f.h)} onPointerMove={move} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}
              className="relative cursor-grab touch-none select-none overflow-hidden rounded-xl border active:cursor-grabbing" style={{ width: `${f.w}rem`, maxWidth: '100%', aspectRatio: `${f.w} / ${f.h}`, borderColor: 'var(--glass-b)' }}
            >
              <img src={src} alt="" draggable={false} onLoad={(e) => setRatio(e.currentTarget.naturalWidth / Math.max(1, e.currentTarget.naturalHeight))} className="pointer-events-none h-full w-full object-cover" style={{ objectPosition: `${px}% ${py}%` }} />
            </div>
            <span className="text-[.74rem] font-medium">{f.label}</span>
          </div>
        ))}
      </div>
      {pos && pos !== '50% 50%' && <button type="button" className="self-start text-[.8rem] font-semibold" style={{ color: '#ff6b7a' }} onClick={() => onChange('')}>{x('إعادة للوسط')}</button>}
    </div>
  );
}

/** Image field: choose a file from the computer (uploaded to R2) or paste a link/path. */
function ImageField({ label, value, onChange, k, placeholder }: { label: string; value: string; onChange: (v: string) => void; k: string; placeholder?: string }) {
  const { x } = useX();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  async function pick(file?: File) {
    if (!file) return;
    setBusy(true); setErr('');
    try {
      const fd = new FormData();
      fd.append('file', await shrink(file), 'image');
      const ac = new AbortController();
      const timer = window.setTimeout(() => ac.abort(), 60000);
      const res = await fetch('/api/upload', { method: 'POST', headers: { authorization: `Bearer ${k}` }, body: fd, signal: ac.signal }).finally(() => window.clearTimeout(timer));
      if (!res.ok) throw new Error(String(res.status));
      onChange(((await res.json()) as { url: string }).url);
      toast.ok(x('تم رفع الصورة بنجاح'));
    } catch (e) { const m = (e as Error).name === 'AbortError' ? 'timeout' : (e as Error).message; setErr(m === '500' ? x('التخزين غير مفعّل بعد (R2)') : m === 'timeout' ? x('انتهت مهلة الرفع، الاتصال بطيء. حاول مرة أخرى') : x('فشل رفع الصورة')); }
    setBusy(false);
  }
  return (
    <div className="flex flex-col gap-1.5 text-[.82rem] font-semibold" style={{ color: 'var(--muted)' }}>
      {label}
      <div className="flex items-center gap-3">
        {value && <img src={value} alt="" className="h-14 w-10 shrink-0 rounded-lg border object-cover" style={{ borderColor: 'var(--glass-b)' }} />}
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <input dir="ltr" className={inp} style={bd} value={value} placeholder={placeholder ?? 'https://… / ' + x('أو الصق رابط')} onChange={(e) => onChange(e.target.value)} />
          <div className="flex flex-wrap items-center gap-2">
            <label className={`${btnG} cursor-pointer ${busy ? 'opacity-60' : ''}`} style={bd}>
              {busy ? x('جارٍ الرفع…') : x('اختر صورة من جهازك')}
              <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="sr-only" disabled={busy} onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ''; }} />
            </label>
            {value && <button type="button" className="text-[.82rem] font-semibold" style={{ color: '#ff6b7a' }} onClick={() => onChange('')}>{x('إزالة')}</button>}
            {err && <span role="alert" className="text-[.82rem] font-semibold" style={{ color: '#ff6b7a' }}>{err}</span>}
          </div>
        </div>
      </div>
    </div>
  );
}
function Field({ label, children, wide }: { label: string; children: ReactNode; wide?: boolean }) {
  return <label className={`flex flex-col gap-1.5 text-[.82rem] font-semibold ${wide ? 'sm:col-span-2' : ''}`} style={{ color: 'var(--muted)' }}>{label}{children}</label>;
}
const Card = ({ children, className = '', ...rest }: { children: ReactNode; className?: string; 'data-gid'?: string }) => (
  <div {...rest} className={`rounded-2xl border ${className}`} style={{ background: 'var(--glass)', borderColor: 'var(--glass-b)', backdropFilter: 'blur(10px)' }}>{children}</div>
);
function Badge({ tone, children }: { tone: 'green' | 'amber' | 'red' | 'gray' | 'blue'; children: ReactNode }) {
  const c = { green: '#27c27a', amber: '#ffb02e', red: '#ff4d5e', gray: '#8d93ad', blue: '#8fb2ff' }[tone];
  return <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[.74rem] font-bold" style={{ color: c, background: `color-mix(in srgb, ${c} 15%, transparent)` }}><i className="h-1.5 w-1.5 rounded-full" style={{ background: c }} />{children}</span>;
}
/** Reload button for the pages whose data changes while the dashboard is open (registrations, tournaments…). */
function RefreshBtn({ onClick }: { onClick: () => unknown }) {
  const { x } = useX();
  const [spin, setSpin] = useState(false);
  return (
    <button type="button" className={btnG} style={{ borderColor: 'var(--glass-b)' }} title={x('تحديث الصفحة')} aria-label={x('تحديث الصفحة')} onClick={() => { setSpin(true); Promise.resolve(onClick()).catch(() => undefined).finally(() => window.setTimeout(() => setSpin(false), 600)); }}>
      <svg viewBox="0 0 24 24" className={`h-4 w-4 ${spin ? 'animate-spin' : ''}`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M21 12a9 9 0 11-3-6.7" /><path d="M21 4v5h-5" /></svg>
      {x('تحديث الصفحة')}
    </button>
  );
}
function PageHead({ title, sub, action, refresh }: { title: string; sub?: string; action?: ReactNode; refresh?: () => unknown }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div><h1 className="text-[1.6rem] font-extrabold leading-tight">{title}</h1>{sub && <p className="mt-1 text-[.92rem]" style={{ color: 'var(--muted)' }}>{sub}</p>}</div>
      {(action || refresh) && <div className="flex flex-wrap items-center gap-2">{refresh && <RefreshBtn onClick={refresh} />}{action}</div>}
    </div>
  );
}
function Drawer({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', k);
    const prev = document.body.style.overflow; document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', k); document.body.style.overflow = prev; };
  }, [onClose]);
  return (
    <div className="backdrop-fade fixed inset-0 z-[90] flex items-end justify-center bg-black/60 backdrop-blur-[2px] sm:items-center sm:p-6" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <aside role="dialog" aria-modal="true" aria-label={title} className={`modal-in flex h-full w-full flex-col sm:h-auto sm:max-h-[90vh] ${wide ? 'sm:max-w-[74rem]' : 'sm:max-w-[42rem]'} sm:rounded-2xl sm:border sm:shadow-2xl`} style={{ background: 'var(--dialog)', borderColor: 'var(--glass-b)' }}>
        <div className="flex items-center justify-between border-b px-6 py-4" style={{ borderColor: 'var(--glass-b)' }}>
          <h2 className="text-[1.15rem] font-extrabold">{title}</h2>
          <button type="button" onClick={onClose} className="grid h-9 w-9 place-items-center rounded-full border" style={{ borderColor: 'var(--glass-b)' }} aria-label="Close"><XI className="h-4 w-4" /></button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
      </aside>
    </div>
  );
}

/* ---------- date-time helpers: local time zone of whoever is editing ---------- */
const pad2 = (n: number) => String(n).padStart(2, '0');
/** The form works in the viewer's own time zone; the stored value is an absolute moment (ISO), shown to everyone in their own zone. */
const toInput = (iso: string) => {
  const d = new Date(iso);
  return !iso || Number.isNaN(d.getTime()) ? '' : `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
};
const fromInput = (v: string) => { const d = new Date(v); return v && !Number.isNaN(d.getTime()) ? d.toISOString() : ''; };
const when = (iso: string) => toInput(iso);
/** A readable date and time (the viewer's own zone), e.g. "20 Nov 2026, 11:00 PM". */
const niceWhen = (iso: string, lang: string) => { const d = new Date(iso); return !iso || Number.isNaN(d.getTime()) ? '' : new Intl.DateTimeFormat(lang === 'ar' ? 'ar-SA-u-ca-gregory-nu-latn' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true }).format(d); };


/** Review of a community tournament: approve, or reject with a reason the owner sees. */
/** A user's tournament its organiser took off the site BEFORE we approved it: not shown to the team at all (after approval it stays, with a badge). */
const hiddenByOrganizer = (t: Adm<Tournament>) => !!t.community && t.published === false && t.community.review !== 'approved';

function ReviewBox({ k, r, can, onDone }: { k: string; r: Adm<Tournament>; can: boolean; onDone: () => void }) {
  const { x } = useX();
  const toast = useToast();
  const [rej, setRej] = useState(false);
  const [note, setNote] = useState('');
  const c = r.community!;
  if (c.review !== 'pending') return null; // once accepted or rejected the review box is gone
  async function send(status: 'approved' | 'rejected', n = '') {
    try { await api(`/tournaments/${r.id}/review`, { method: 'PUT', key: k, body: JSON.stringify({ status, note: n }) }); toast.ok(x('تمت المراجعة')); setRej(false); setNote(''); onDone(); }
    catch { toast.err(x('تعذّر تنفيذ العملية')); }
  }
  return (
    <div className="w-full border-t pt-3" style={{ borderColor: 'var(--glass-b)' }}>
      <div className="flex flex-wrap items-center gap-2">
        {can && <button className={btnP} style={gradBtn} onClick={() => send('approved')}>{x('قبول')}</button>}
        {can && !rej && <button className={btnG} style={{ borderColor: 'var(--glass-b)', color: '#ff6b7a' }} onClick={() => setRej(true)}>{x('رفض')}</button>}
      </div>
      {rej && (
        <div className="mt-2.5 grid gap-2">
          <textarea rows={2} dir="auto" maxLength={300} className={inp} style={{ borderColor: 'var(--glass-b)' }} placeholder={x('سبب الرفض (يظهر لصاحب البطولة)')} value={note} onChange={(e) => setNote(e.target.value)} />
          <div className="flex gap-2">
            <button className={btnG} style={{ borderColor: 'var(--glass-b)', color: '#ff6b7a' }} disabled={!note.trim()} onClick={() => send('rejected', note.trim())}>{x('تأكيد الرفض')}</button>
            <button className={btnG} style={{ borderColor: 'var(--glass-b)' }} onClick={() => setRej(false)}>{x('إلغاء')}</button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------- Overview ---------- */
type SiteStats = { visits: { day: string; views: number; visits: number }[]; regs: { total: number; perDay: { day: string; n: number }[] } | null; tours?: { live: number; upcoming: number; completed: number; fromBrackets: number }; usersTotal?: number | null; migrate?: boolean };
/** Small bar chart (one bar per day, value above, day below); no library. */
function Bars({ data, color = '#3d7bff' }: { data: { day: string; n: number }[]; color?: string }) {
  const max = Math.max(1, ...data.map((d) => d.n));
  return (
    <div dir="ltr" className="mt-3 flex h-40 items-end gap-1" role="img" aria-label={data.map((d) => `${d.day}: ${d.n}`).join(', ')}>
      {data.map((d) => (
        <div key={d.day} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1" title={`${d.day}: ${d.n}`}>
          <span className="text-[.62rem] font-bold leading-none" style={{ color: 'var(--muted)' }}>{d.n || ''}</span>
          <div className="w-full rounded-t" style={{ height: `${Math.max(d.n ? 4 : 2, (d.n / max) * 100)}%`, maxHeight: 'calc(100% - 30px)', background: color, opacity: d.n ? 1 : 0.25 }} />
          <span className="text-[.6rem] leading-none" style={{ color: 'var(--muted)' }}>{d.day.slice(8)}</span>
        </div>
      ))}
    </div>
  );
}
function OverviewTab({ k, go, owner }: { k: string; go: (t: Tab) => void; owner?: boolean }) {
  const can = useCan();
  const { x } = useX();
  const [news, setNews] = useState<Adm<NewsItem>[]>([]);
  const [tours, setTours] = useState<Adm<Tournament>[]>([]);
  const [regs, setRegs] = useState<Reg[]>([]);
  const [st, setSt] = useState<SiteStats | null>(null);
  const load = () => Promise.all([
    api<SiteStats>('/admin/stats', { key: k }).then(setSt).catch(() => undefined),
    api<Adm<NewsItem>[]>('/news', { key: k }).then(setNews).catch(() => undefined),
    api<Adm<Tournament>[]>('/tournaments', { key: k }).then(setTours).catch(() => undefined),
    can('regs', 'view') ? api<Reg[]>('/registrations', { key: k }).then(setRegs).catch(() => undefined) : Promise.resolve(),
  ]);
  useEffect(() => { void load(); }, [k]); // eslint-disable-line react-hooks/exhaustive-deps
  const now = Date.now();
  const upcoming = tours.filter((t) => t.published !== false && statusOf(t, now) === 'upcoming').length;
  const live = tours.filter((t) => t.published !== false && statusOf(t, now) === 'live').length;
  const done = tours.filter((t) => t.published !== false && statusOf(t, now) === 'completed').length;
  const day = regs.filter((r) => now - Date.parse(`${r.created_at.replace(' ', 'T')}Z`) < 864e5).length;
  const sum = (a: { visits?: number; views?: number }[], f: 'visits' | 'views') => a.reduce((t, r) => t + (r[f] ?? 0), 0);
  const vis = st?.visits ?? [];
  // all tournaments held (site ones + organisers' brackets with registration on); falls back to the site list until the numbers arrive
  const tc = st?.tours ?? { live, upcoming, completed: done, fromBrackets: 0 };
  const stats = [
    { icon: EyeI, label: x('الزيارات'), value: vis.length ? vis[vis.length - 1].visits : 0, note: `${x('آخر 7 أيام')}: ${sum(vis.slice(-7), 'visits')} · ${x('مشاهدات الصفحات')}: ${sum(vis.slice(-7), 'views')}`, tab: 'overview' as Tab },
    { icon: UsersI, label: x('إجمالي حسابات الموقع'), value: st?.usersTotal ?? '—', note: x('الحسابات المسجلة في الموقع'), tab: (owner ? 'members' : 'overview') as Tab },
    { icon: CupI, label: x('إجمالي البطولات'), value: tc.live + tc.upcoming + tc.completed, note: `${tc.live} ${x('مباشرة')} · ${tc.upcoming} ${x('قادمة')} · ${tc.completed} ${x('منتهية')}`, tab: 'tournaments' as Tab },
    ...(can('regs', 'view') ? [{ icon: UsersI, label: x('المسجلون في كل البطولات'), value: st?.regs?.total ?? regs.length, note: `${day} · ${x('آخر 24 ساعة')}`, tab: 'regs' as Tab }] : []),
    { icon: NewsI, label: x('أخبار منشورة'), value: news.filter((n) => n.published !== false).length, note: `${x('من أصل')} ${news.length}`, tab: 'news' as Tab },
  ];
  return (
    <div>
      <PageHead title={x('نظرة عامة')} sub={x('ملخص سريع لكل شيء في الموقع')} refresh={load} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {stats.map((s) => (
          <button key={s.label} type="button" onClick={() => go(s.tab)} className="text-start">
            <Card className="relative h-full overflow-hidden p-5 transition hover:-translate-y-0.5">
              <span className="grid h-10 w-10 place-items-center rounded-xl text-white" style={gradBtn}><s.icon className="h-5 w-5" /></span>
              <div className="mt-4 text-[2.2rem] font-black leading-none">{s.value}</div>
              <div className="mt-1.5 text-[.9rem] font-semibold">{s.label}</div>
              <div className="text-[.8rem]" style={{ color: 'var(--muted)' }}>{s.note}</div>
              <div aria-hidden="true" className="pointer-events-none absolute -end-8 -top-8 h-28 w-28 rounded-full opacity-30 blur-2xl" style={{ background: '#3d7bff' }} />
            </Card>
          </button>
        ))}
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <div className="mb-1 flex items-baseline justify-between gap-2"><h2 className="font-extrabold">{x('زيارات يومية')}</h2><span className="text-[.78rem]" style={{ color: 'var(--muted)' }}>{x('آخر 14 يوم')}</span></div>
          <Bars data={vis.slice(-14).map((r) => ({ day: r.day, n: r.visits }))} />
          <p className="mt-2 text-[.78rem]" style={{ color: 'var(--muted)' }}>{st?.migrate ? x('العدّاد يحتاج جدول page_views في قاعدة البيانات (انظر schema.sql).') : x('زيارة = جلسة تصفح، ومشاهدة = صفحة مفتوحة')}</p>
        </Card>
        {st?.regs && (
          <Card className="p-5">
            <div className="mb-1 flex items-baseline justify-between gap-2"><h2 className="font-extrabold">{x('تسجيلات يومية')}</h2><span className="text-[.78rem]" style={{ color: 'var(--muted)' }}>{x('آخر 14 يوم')}</span></div>
            <Bars data={st.regs.perDay.slice(-14).map((r) => ({ day: r.day, n: r.n }))} color="#27c27a" />
          </Card>
        )}
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        <Card className="p-5">
          <div className="mb-3 flex items-center justify-between"><h2 className="font-extrabold">{x('أحدث التسجيلات')}</h2><button type="button" className="text-[.85rem] font-semibold" style={{ color: 'var(--link-on)' }} onClick={() => go('regs')}>{x('عرض كل التسجيلات')}</button></div>
          <ul className="divide-y" style={{ borderColor: 'var(--glass-b)' }}>
            {regs.slice(0, 6).map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-3 py-2.5 text-[.9rem]" style={{ borderColor: 'var(--glass-b)' }}>
                <div className="min-w-0"><b dir="ltr" className="block truncate">{r.team_name || r.plato_id}</b><span className="block truncate text-[.8rem]" style={{ color: 'var(--muted)' }}>{r.tournament_name}</span></div>
                <span dir="ltr" className="shrink-0 text-[.78rem]" style={{ color: 'var(--muted)' }}>{r.created_at.slice(0, 16)}</span>
              </li>
            ))}
            {!regs.length && <li className="py-6 text-center" style={{ color: 'var(--muted)' }}>{x('لا توجد تسجيلات بعد.')}</li>}
          </ul>
        </Card>
        <Card className="p-5">
          <h2 className="mb-3 font-extrabold">{x('إجراءات سريعة')}</h2>
          <div className="flex flex-col gap-2.5">
            <button type="button" className={btnP} style={gradBtn} onClick={() => go('news')}>{x('+ خبر جديد')}</button>
            <button type="button" className={btnP} style={gradBtn} onClick={() => go('tournaments')}>{x('+ بطولة جديدة')}</button>
          </div>
        </Card>
      </div>
    </div>
  );
}

/* ---------- News ---------- */
const emptyNews = (): Adm<NewsItem> => ({ id: '', date: new Date().toISOString().slice(0, 10), tag: 'update', title: { ar: '', en: '' }, summary: { ar: '', en: '' }, image: '', href: '', published: true });

function NewsTab({ k, onAuthFail }: { k: string; onAuthFail: () => void }) {
  const can = useCan();
  const { lang, x } = useX();
  const [rows, setRows] = useState<Adm<NewsItem>[]>([]);
  const [f, setF] = useState<Adm<NewsItem> | null>(null);
  const toast = useToast();
  const load = useCallback(() => { api<Adm<NewsItem>[]>('/news', { key: k }).then(setRows).catch(() => toast.err(x('تعذّر تحميل الأخبار'))); }, [k]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(load, [load]);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!f) return;
    try {
      await api(f.id ? `/news/${f.id}` : '/news', { method: f.id ? 'PUT' : 'POST', body: JSON.stringify(f), key: k });
      setF(null); toast.ok(x(f.id ? 'تم التحديث بنجاح' : 'تمت الإضافة بنجاح')); load();
    } catch (err) { if ((err as Error).message === '401') onAuthFail(); else toast.err(why(err, x('تحقق من التاريخ والعنوان'))); }
  }
  async function del(id: string) {
    if (!window.confirm(x('حذف هذا الخبر؟'))) return;
    await api(`/news/${id}`, { method: 'DELETE', key: k }).then(() => toast.ok(x('تم الحذف بنجاح'))).catch(() => toast.err(x('تعذّر تنفيذ العملية')));
    load();
  }

  return (
    <div>
      <PageHead refresh={load} title={`${x('الأخبار')} (${rows.length})`} sub={x('أضف وعدّل أخبار الموقع')} action={can('news', 'add') ? <button className={btnP} style={gradBtn} onClick={() => { setF(emptyNews()); }}>{x('+ خبر جديد')}</button> : undefined} />
      <div className="flex flex-col gap-2.5">
        {rows.map((r) => (
          <Card key={r.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="min-w-0 flex-1">
              <div className="truncate font-bold">{r.title[lang] || r.title.ar || r.title.en}</div>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-[.8rem]" style={{ color: 'var(--muted)' }}>
                <span dir="ltr">{r.date}</span><Badge tone="blue">{x(TAG_AR[r.tag])}</Badge>
                {r.published === false ? <Badge tone="gray">{x('مسودة')}</Badge> : <Badge tone="green">{x('منشور')}</Badge>}
              </div>
            </div>
            <div className="flex gap-2">
              {can('news', 'edit') && (<button className={btnG} style={bd} title={x('تعديل')} aria-label={x('تعديل')} onClick={() => { setF({ ...r, image: r.image ?? '', href: r.href ?? '' }); }}><PenI className="h-4 w-4" /></button>)}
              {can('news', 'delete') && (<button className={btnG} style={{ ...bd, color: '#ff6b7a' }} title={x('حذف')} aria-label={x('حذف')} onClick={() => del(r.id)}><TrashI className="h-4 w-4" /></button>)}
            </div>
          </Card>
        ))}
        {!rows.length && <Card className="p-8 text-center"><span style={{ color: 'var(--muted)' }}>{x('لا توجد أخبار بعد.')}</span></Card>}
      </div>

      {f && (
        <Drawer title={x(f.id ? 'تعديل الخبر' : 'خبر جديد')} onClose={() => setF(null)}>
          <form onSubmit={save} className="grid gap-4">
            <Field label={x('العنوان (عربي)')}><input className={inp} style={bd} value={f.title.ar} onChange={(e) => setF({ ...f, title: { ...f.title, ar: e.target.value } })} /></Field>
            <Field label="Title (English)"><input dir="ltr" className={inp} style={bd} value={f.title.en} onChange={(e) => setF({ ...f, title: { ...f.title, en: e.target.value } })} /></Field>
            <Field label={x('الملخص (عربي)')}><textarea rows={5} placeholder={x('اكتب كل نقطة في سطر يبدأ بـ -')} className={inp} style={bd} value={f.summary.ar} onChange={(e) => setF({ ...f, summary: { ...f.summary, ar: e.target.value } })} /></Field>
            <Field label="Summary (English)"><textarea dir="ltr" rows={5} placeholder="Write each point on its own line starting with -" className={inp} style={bd} value={f.summary.en} onChange={(e) => setF({ ...f, summary: { ...f.summary, en: e.target.value } })} /></Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={x('التاريخ')}><input type="date" dir="ltr" className={`${inp} dt-in`} style={bd} value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} required /></Field>
              <Field label={x('التصنيف')}>
                <select className={sel} style={bd} value={f.tag} onChange={(e) => setF({ ...f, tag: e.target.value as NewsTag })}>
                  {(Object.keys(TAG_AR) as NewsTag[]).map((g) => <option key={g} value={g}>{x(TAG_AR[g])}</option>)}
                </select>
              </Field>
            </div>
            <ImageField k={k} label={x('رابط الصورة (اختياري)')} value={f.image ?? ''} onChange={(v) => setF({ ...f, image: v })} />
            <Field label={x('رابط الخبر (اختياري)')}><input dir="ltr" className={inp} style={bd} value={f.href ?? ''} placeholder="https://…" onChange={(e) => setF({ ...f, href: e.target.value })} /></Field>
            <label className="flex items-center gap-2.5 text-[.9rem]"><input type="checkbox" className="h-4 w-4" checked={f.published !== false} onChange={(e) => setF({ ...f, published: e.target.checked })} />{x('منشور (يظهر في الموقع)')}</label>
            <div className="flex gap-3 pt-2"><button className={btnP} style={gradBtn} type="submit">{x('حفظ')}</button><button type="button" className={btnG} style={bd} onClick={() => setF(null)}>{x('إلغاء')}</button></div>
          </form>
        </Drawer>
      )}
    </div>
  );
}

/* ---------- Tournaments ---------- */
const emptyT = (): Adm<Tournament> => ({ id: '', gameId: '', name: { ar: '', en: '' }, format: { ar: '', en: '' }, prize: { ar: '', en: '' }, startsAt: '', endsAt: '', slots: { filled: 0, total: 0 }, mode: 'solo', tier: 'regular', registerUrl: '', image: '', winner: { ar: '', en: '' }, winnerMembers: [], published: true });
const ST_TONE = { live: 'red', upcoming: 'amber', completed: 'gray' } as const;
const ST_AR = { live: 'مباشرة', upcoming: 'قادمة', completed: 'منتهية' } as const;

/** Registration text of a site tournament: one version per language. Shown on the site's registration card AND on the standalone registration page, so it has its own place (works with the link switched off). */
function RegDescription({ id, k }: { id: string; k: string }) {
  const { x } = useX();
  const toast = useToast();
  type V = { ar: string; en: string; dAr: string; dEn: string };
  const [v, setV] = useState<V>({ ar: '', en: '', dAr: '', dEn: '' });
  const [was, setWas] = useState<V>({ ar: '', en: '', dAr: '', dEn: '' });
  const [ready, setReady] = useState(false);
  useEffect(() => {
    api<{ description?: string; descriptionEn?: string; doneMsg?: string; doneMsgEn?: string }>(`/tournaments/${id}/join`, { key: k })
      .then((d) => { const n = { ar: d.description ?? '', en: d.descriptionEn ?? '', dAr: d.doneMsg ?? '', dEn: d.doneMsgEn ?? '' }; setV(n); setWas(n); setReady(true); })
      .catch(() => setReady(true));
  }, [id, k]);
  async function save() {
    const n = { ar: v.ar.trim(), en: v.en.trim(), dAr: v.dAr.trim(), dEn: v.dEn.trim() };
    if (n.ar === was.ar && n.en === was.en && n.dAr === was.dAr && n.dEn === was.dEn) return;
    try {
      await api(`/tournaments/${id}/join`, { method: 'PUT', body: JSON.stringify({ description: n.ar, descriptionEn: n.en, doneMsg: n.dAr, doneMsgEn: n.dEn }), key: k });
      setWas(n); toast.ok(x('تم الحفظ'));
    } catch { toast.err(x('تعذّر تنفيذ العملية')); }
  }
  const area = (key: keyof V, label: string, dir: 'rtl' | 'ltr', max: number, rows = 5) => (
    <label className="grid gap-1 text-[.85rem]" style={{ color: 'var(--muted)' }}>{label}
      <textarea dir={dir} className={`${inp} resize-y`} style={{ ...bd, minHeight: `${rows}rem` }} maxLength={max} value={v[key]} onChange={(e) => setV({ ...v, [key]: e.target.value })} onBlur={() => { void save(); }} />
    </label>
  );
  return (
    <Fold title={x('نصوص التسجيل')} note={x('تظهر في بطاقة التسجيل بالموقع وفي صفحة رابط التسجيل. اكتب نسخة لكل لغة (إذا كتبت واحدة تظهر للغتين).')}>
      {!ready ? <p style={{ color: 'var(--muted)' }}>…</p> : (
        <div className="grid gap-3">
          {area('ar', x('وصف التسجيل (عربي)'), 'rtl', 600)}
          {area('en', x('وصف التسجيل (إنجليزي)'), 'ltr', 600)}
          {area('dAr', x('رسالة بعد التسجيل (عربي)'), 'rtl', 400, 4)}
          {area('dEn', x('رسالة بعد التسجيل (إنجليزي)'), 'ltr', 400, 4)}
          <small style={{ color: 'var(--muted)' }}>{x('تتحول الروابط في الرسالة إلى روابط قابلة للنقر تلقائياً. إن تُركت فارغة تظهر الرسالة الافتراضية')}</small>
        </div>
      )}
    </Fold>
  );
}

/** Publish switch: big and coloured on purpose, so it is the first thing the eye finds (green = visible on the site, amber = hidden). */
function PublishToggle({ on, onChange, busy }: { on: boolean; onChange: (v: boolean) => void; busy?: boolean }) {
  const { x } = useX();
  const c = on ? '39,194,122' : '255,176,46';
  return (
    <button type="button" role="switch" aria-checked={on} disabled={busy} onClick={() => onChange(!on)}
      className="flex w-full items-center gap-4 rounded-2xl border-2 p-4 text-start transition disabled:opacity-60"
      style={{ borderColor: `rgb(${c})`, background: `linear-gradient(135deg, rgba(${c},.22), rgba(${c},.08))`, boxShadow: `0 0 0 4px rgba(${c},.12)`, color: 'var(--text)' }}>
      <span className={`st-sw ${on ? 'on' : ''}`} style={{ background: on ? 'rgb(39,194,122)' : undefined, width: 56, height: 32 }} aria-hidden="true"><i style={{ width: 26, height: 26, top: 3 }} /></span>
      <span className="min-w-0 flex-1">
        <b className="block text-[1.05rem]">{on ? x('البطولة منشورة') : x('البطولة غير منشورة')}</b>
        <small style={{ color: 'var(--muted)' }}>{on ? x('تظهر الآن للزوار في الموقع. اضغط لإخفائها') : x('مخفية عن الزوار. اضغط لنشرها في الموقع')}</small>
      </span>
    </button>
  );
}

/** The tournament's own fields (name, game, prize, date, seats, image, winner, publish). nameOnly = the first step of "new tournament": just the name. */
function TournamentFields({ f, setF, k, nameOnly, hidePublish, onImage, noTier }: { f: Adm<Tournament>; setF: (t: Adm<Tournament>) => void; k: string; nameOnly?: boolean; hidePublish?: boolean; onImage?: (url: string) => void; noTier?: boolean }) {
  const { lang, x } = useX();
  const GAMES = useGames();
  const pair = (name: 'name' | 'format' | 'prize', label: string, en: string, ph = '') => (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label={lang === 'en' ? `${en} (Arabic)` : `${label} (عربي)`}><input className={inp} style={bd} value={f[name]?.ar ?? ''} placeholder={ph} onChange={(e) => setF({ ...f, [name]: { ar: e.target.value, en: f[name]?.en ?? '' } })} /></Field>
      <Field label={`${en} (English)`}><input dir="ltr" className={inp} style={bd} value={f[name]?.en ?? ''} onChange={(e) => setF({ ...f, [name]: { en: e.target.value, ar: f[name]?.ar ?? '' } })} /></Field>
    </div>
  );

  return (
    <>
      {pair('name', x('اسم البطولة'), 'Name')}
      {!nameOnly && (
        <>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={x('اللعبة')}><select className={sel} style={bd} value={f.gameId || GAMES[0]?.id || ''} onChange={(e) => setF({ ...f, gameId: e.target.value })}>{GAMES.map((g) => <option key={g.id} value={g.id}>{g.name[lang]}</option>)}</select></Field>
              {!noTier && <Field label={x('الفئة')}><select className={sel} style={bd} value={f.tier ?? 'regular'} onChange={(e) => setF({ ...f, tier: e.target.value as 'major' | 'regular' })}><option value="regular">{x('عادية')}</option><option value="major">{lang === 'en' ? 'Major' : 'بطولة كبرى'}</option></select></Field>}
              <Field label={x('النوع')}><select className={sel} style={bd} value={f.mode ?? 'solo'} onChange={(e) => setF({ ...f, mode: e.target.value as 'solo' | 'team' })}><option value="solo">{x('فردي (Plato ID)')}</option><option value="team">{x('فرق (اسم الفريق + القائد + الأعضاء)')}</option></select></Field>
            </div>
            {pair('format', x('النظام'), 'Format', x('فردي · أسرع لفة'))}
            {pair('prize', x('الجائزة'), 'Prize', x('5,000 ريال'))}
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={x('تاريخ بداية البطولة')}><StartPicker lang={lang === 'en' ? 'en' : 'ar'} inpCls={`${inp} dt-in`} selCls={sel} style={bd} value={toInput(f.startsAt)} onChange={(v) => setF({ ...f, startsAt: fromInput(v) })} required /></Field>
              {!!f.id && (
              <Field label={x('تاريخ نهاية البطولة')}><StartPicker lang={lang === 'en' ? 'en' : 'ar'} inpCls={`${inp} dt-in`} selCls={sel} style={bd} value={toInput(f.endsAt)} onChange={(v) => setF({ ...f, endsAt: fromInput(v) })} /><p className="mt-1 text-[.8rem]" style={{ color: 'var(--muted)' }}>{x('يظهر في الموقع بعد تحديد الفائز')}</p></Field>
              )}
              <Field label={x('تحديد عدد المقاعد')}>
                <div className="flex items-center gap-3">
                  <button type="button" role="switch" aria-checked={f.slots.total > 0} aria-label={x('تحديد عدد المقاعد')} className={`st-sw ${f.slots.total > 0 ? 'on' : ''}`} onClick={() => setF({ ...f, slots: { ...f.slots, total: f.slots.total > 0 ? 0 : 16 } })}><i /></button>
                  {f.slots.total > 0 ? <input type="number" min={1} className={inp} style={bd} value={f.slots.total} onChange={(e) => setF({ ...f, slots: { ...f.slots, total: Math.max(1, Number(e.target.value)) } })} /> : <span style={{ color: 'var(--muted)' }}>{x('غير محدود')} ∞</span>}
                </div>
              </Field>
              <Field label={x('المسجّلين حالياً (يزيد تلقائياً مع كل تسجيل)')}><input type="number" min={0} className={inp} style={bd} value={f.slots.filled} onChange={(e) => setF({ ...f, slots: { ...f.slots, filled: Number(e.target.value) } })} /></Field>
            </div>
            <ImageField k={k} label={x('رابط الصورة (اختياري)')} value={f.image ?? ''} onChange={(v) => { if (onImage) onImage(v); else setF({ ...f, image: v }); }} />
            {f.image && <FocusPicker src={f.image} pos={f.imagePos ?? ''} onChange={(p) => setF({ ...f, imagePos: p })} />}
            {!hidePublish && <PublishToggle on={f.published !== false} onChange={(v) => setF({ ...f, published: v })} />}
        </>
      )}
    </>
  );
}


const FMT_AR: Record<BFormat, string> = { single: 'خروج المغلوب (فردي)', double: 'خروج مزدوج', rr: 'دوري (كل لاعب ضد الكل)', swiss: 'سويسري', groups: 'مجموعات ثم إقصائيات', ffa: 'لوحة صدارة (الكل ضد الكل)' };
const FMT_EN: Record<BFormat, string> = { single: 'Single elimination', double: 'Double elimination', rr: 'Round robin', swiss: 'Swiss', groups: 'Groups then knockout', ffa: 'Leaderboard (free-for-all)' };

/** "New tournament" of the dashboard: the very same form as the organisers' tool (details, format, places, registration link + its designer), plus the admin-only settings in their own block. */
function AdminNewTournament({ k, onClose, onAuthFail, onMade }: { k: string; onClose: () => void; onAuthFail: () => void; onMade: (t: Adm<Tournament>) => void }) {
  const { lang, x } = useX();
  const L2: 'ar' | 'en' = lang === 'en' ? 'en' : 'ar';
  const toast = useToast();
  const wide = useMedia('(min-width:1100px)');
  const [title, setTitle] = useState('');
  const [org, setOrgName] = useState('');
  const [fmt, setFmt] = useState<BFormat>('single');
  const [lo, setLo] = useState(fmtInit());
  const [info, setInfo] = useState<BInfo>({ startsAt: defaultStart(), total: 0, mode: 'solo' });
  const [reg, setReg] = useState<RegOpts>(regInit);
  const [designing, setDesigning] = useState(false);
  const [ex, setEx] = useState<{ nameEn: string; prizeEn: string; tier: 'regular' | 'major'; filled: number; image: string; imagePos: string; published: boolean; fAr: string | null; fEn: string | null }>({ nameEn: '', prizeEn: '', tier: 'regular', filled: 0, image: '', imagePos: '', published: false, fAr: null, fEn: null });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const fmtLabels = L2 === 'en' ? FMT_EN : FMT_AR;
  useEffect(() => { window.scrollTo(0, 0); }, []);

  async function pickCover(f: File | null) {
    if (!f) { setEx((o) => ({ ...o, image: '', imagePos: '' })); return; }
    try {
      const fd = new FormData(); fd.append('file', await shrinkImage(f, 1280), 'image');
      const res = await fetch('/api/upload', { method: 'POST', headers: { authorization: `Bearer ${k}` }, body: fd });
      if (!res.ok) throw new Error(String(res.status));
      const j = (await res.json()) as { url: string };
      setEx((o) => ({ ...o, image: j.url }));
    } catch { toast.err(x('تعذّر تنفيذ العملية')); }
  }

  async function create() {
    if (!title.trim()) { setMsg(x('اكتب اسم البطولة أولاً')); return; }
    if (!info.gameId) { setMsg(x('اختر اللعبة')); return; }
    if (!info.startsAt) { setMsg(x('حدد تاريخ ووقت البداية')); return; }
    setBusy(true); setMsg('');
    const total = info.total ?? 0;
    const body: Adm<Tournament> = {
      ...emptyT(), gameId: info.gameId, name: { ar: title.trim(), en: ex.nameEn.trim() },
      format: { ar: ex.fAr ?? FMT_AR[fmt], en: ex.fEn ?? FMT_EN[fmt] }, prize: { ar: (info.prize ?? '').trim(), en: ex.prizeEn.trim() },
      startsAt: info.startsAt ?? '', slots: { filled: Math.max(0, ex.filled), total }, mode: info.mode ?? 'solo', tier: ex.tier,
      image: ex.image, ...(ex.imagePos ? { imagePos: ex.imagePos } : {}), published: ex.published,
    };
    let made: { id?: string } | undefined;
    try { made = await api<{ id?: string }>('/tournaments', { method: 'POST', body: JSON.stringify(body), key: k }); }
    catch (err) { setBusy(false); if ((err as Error).message === '401') onAuthFail(); else setMsg(why(err, x('تحقق من الاسم وتاريخ البداية'))); return; }
    const id = made?.id;
    if (!id) { setBusy(false); onClose(); return; }
    let partial = false;
    // the empty bracket with the chosen format and places, exactly as the organisers' tool builds it
    try {
      const opts = hasOpts(fmt) ? toOpts(fmt, lo, 0) : undefined;
      const bracket: Bracket = { ...setOrg(buildBracket(fmt, [], opts, lo), org), info: reg.on && reg.showCount ? info : { ...info, showCount: false }, ...(reg.on && reg.auto ? {} : { auto: false as const }) };
      await api(`/tournaments/${id}/bracket`, { method: 'PUT', body: JSON.stringify({ bracket, streamUrl: '', streamLive: false }), key: k });
    } catch { partial = true; }
    // the registration link (switch, auto-close, questions)
    if (reg.on) {
      try {
        await api(`/tournaments/${id}/join`, { method: 'PUT', key: k, body: JSON.stringify({ enabled: true, mode: info.mode ?? 'solo', cap: Math.min(1000, total), startsAt: info.startsAt, closesAt: reg.autoClose ? (reg.closeAt || defaultClose(info.startsAt)) : 0, form: reg.form, ...(ex.image ? { cover: ex.image } : {}), ...(reg.done.trim() ? { doneMsg: reg.done.trim() } : {}) }) });
      } catch { partial = true; }
    }
    try {
      const list = await api<Adm<Tournament>[]>('/tournaments', { key: k });
      const row = list.find((q) => q.id === id);
      if (partial) toast.err(x('تم إنشاء البطولة، لكن تعذّر حفظ بعض الإعدادات. راجعها داخل البطولة')); else toast.ok(x('تمت الإضافة بنجاح'));
      setBusy(false);
      if (row) { onMade(row); return; }
    } catch { /* fall through */ }
    setBusy(false); onClose();
  }

  const back = <button type="button" className={btnG} style={bd} onClick={onClose}>{x('رجوع إلى البطولات')}</button>;
  if (designing) {
    return (
      <div className="grid gap-3">
        <RegFormEditor lang={L2} title={title} org={org} mode={info.mode ?? 'solo'} cover={ex.image} onCover={(f) => void pickCover(f)} desc="" onDesc={() => undefined} hideDesc form={reg.form} onForm={(form) => setReg((o) => ({ ...o, form }))} onClose={() => setDesigning(false)} />
      </div>
    );
  }
  const extras = (
    <div className="grid gap-4 rounded-xl border p-3.5" style={bd}>
      <b className="text-[.95rem]">{x('إعدادات الأدمن')}</b>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={x('اسم البطولة بالإنجليزي')}><input dir="ltr" className={inp} style={bd} value={ex.nameEn} onChange={(e) => setEx({ ...ex, nameEn: e.target.value })} /></Field>
        <Field label={x('الجائزة بالإنجليزي')}><input dir="ltr" className={inp} style={bd} value={ex.prizeEn} onChange={(e) => setEx({ ...ex, prizeEn: e.target.value })} /></Field>
        <Field label={x('نص النظام (عربي)')}><input className={inp} style={bd} value={ex.fAr ?? FMT_AR[fmt]} onChange={(e) => setEx({ ...ex, fAr: e.target.value })} /></Field>
        <Field label={x('نص النظام (إنجليزي)')}><input dir="ltr" className={inp} style={bd} value={ex.fEn ?? FMT_EN[fmt]} onChange={(e) => setEx({ ...ex, fEn: e.target.value })} /></Field>
        <Field label={x('الفئة')}><select className={sel} style={bd} value={ex.tier} onChange={(e) => setEx({ ...ex, tier: e.target.value as 'major' | 'regular' })}><option value="regular">{x('عادية')}</option><option value="major">{lang === 'en' ? 'Major' : 'بطولة كبرى'}</option></select></Field>
        <Field label={x('المسجّلين حالياً (يزيد تلقائياً مع كل تسجيل)')}><input type="number" min={0} className={inp} style={bd} value={ex.filled} onChange={(e) => setEx({ ...ex, filled: Math.max(0, Number(e.target.value) || 0) })} /></Field>
      </div>
      <ImageField k={k} label={x('رابط الصورة (اختياري)')} value={ex.image} onChange={(v) => setEx((o) => ({ ...o, image: v }))} />
      {ex.image && <FocusPicker src={ex.image} pos={ex.imagePos} onChange={(p) => setEx((o) => ({ ...o, imagePos: p }))} />}
      <PublishToggle on={ex.published} onChange={(v) => setEx((o) => ({ ...o, published: v }))} />
    </div>
  );
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-3">{back}<h2 className="text-[1.15rem] font-extrabold">{x('بطولة جديدة')}</h2></div>
      <div className="grid gap-4 rounded-2xl border p-5" style={{ borderColor: 'var(--glass-b)', background: 'var(--glass)' }}>
        <InfoFields wide={wide} lang={L2} title={title} onTitle={setTitle} org={org} onOrg={setOrgName} fmt={fmt} onFmt={setFmt} lo={lo} onLo={setLo} players={0} fmtLabels={fmtLabels}
          placeOpt={{ on: lo.place, disabled: false, set: (on) => setLo({ ...lo, place: on }), to: lo.placeTo, setTo: (n) => setLo({ ...lo, placeTo: n }) }}
          info={info} onInfo={(pt) => setInfo((o) => ({ ...o, ...pt }))}
          after={<div className="grid gap-4"><NewRegOpts lang={L2} v={reg} onChange={(pt) => setReg((o) => ({ ...o, ...pt }))} startsAt={info.startsAt} onDesign={() => setDesigning(true)} />{extras}</div>} />
        <div><button type="button" className={btnP} style={gradBtn} disabled={busy} onClick={() => { void create(); }}>{busy ? x('جاري الإنشاء…') : x('إنشاء البطولة')}</button></div>
        {msg && <p role="status" className="text-[.85rem]" style={{ color: '#ffb02e' }}>{msg}</p>}
      </div>
    </div>
  );
}

/* ---------- Shared editing of a tournament ---------- */
type TEd = { kind: 'admin' | 'user'; id: string; label: string; perms: string[] };
const T_KEYS = ['tree', 'info', 'join', 'regs'] as const;
const T_LABEL: Record<string, string> = { tree: 'الشجرة (النتائج واللاعبون)', info: 'معلومات البطولة', join: 'رابط التسجيل', regs: 'المسجلون وإجاباتهم' };
const T_ERR: Record<string, string> = {
  bad_user: 'اسم المستخدم غير صالح', bad_handle: 'اسم المستخدم غير صالح: حروف إنجليزية وأرقام و _ فقط', no_user: 'لم يتم العثور على حساب بهذا الاسم', owner: 'هذا هو المشرف الرئيسي وعنده كل الصلاحيات',
  disabled: 'هذا الحساب موقوف', no_perms: 'اختر صلاحية واحدة على الأقل', limit: 'وصلت الحد الأقصى للمحررين (10)', no_bracket: 'هذه البطولة ما فيها قرعة بعد، أنشئ القرعة أولاً',
  migrate: 'هذه الميزة تحتاج تحديث قاعدة البيانات (جدول tournament_editors في schema.sql)',
};

/** Owner only: who may work on this tournament besides the dashboard's admins, and what each may do. */
function TournamentEditors({ id, k, onAuthFail }: { id: string; k: string; onAuthFail: () => void }) {
  const { x } = useX();
  const toast = useToast();
  const [rows, setRows] = useState<TEd[] | null>(null);
  const [max, setMax] = useState(10);
  const [migrate, setMigrate] = useState(false);
  const [kind, setKind] = useState<'admin' | 'user'>('admin');
  const [name, setName] = useState('');
  const [pm, setPm] = useState<string[]>(['tree', 'info']);
  const [busy, setBusy] = useState(false);
  const keysFor = (kd: 'admin' | 'user') => T_KEYS.filter((q) => kd === 'admin' || q !== 'info');
  const load = useCallback(() => {
    api<{ max: number; editors: TEd[] }>(`/tournaments/${id}/editors`, { key: k })
      .then((r) => { setRows(r.editors); setMax(r.max); setMigrate(false); })
      .catch((e: Error & { detail?: string }) => { if (e.message === '401') onAuthFail(); else { setRows([]); setMigrate(e.detail === 'migrate'); } });
  }, [id, k]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(load, [load]);
  const fail = (e: unknown) => { const d = (e as Error & { detail?: string }).detail ?? ''; if ((e as Error).message === '401') onAuthFail(); else toast.err(T_ERR[d] ? x(T_ERR[d]) : why(e, x('تعذّر تنفيذ العملية'))); };
  const toggle = (list: string[], key: string) => (list.includes(key) ? list.filter((q) => q !== key) : [...list, key]);
  async function add() {
    const v = name.trim().replace(/^@/, '').toLowerCase();
    if (!v) { toast.err(x(kind === 'admin' ? 'اكتب اسم المستخدم (يوزر الأدمن)' : 'اكتب اسم المستخدم')); return; }
    if (!pm.length) { toast.err(x(T_ERR.no_perms)); return; }
    setBusy(true);
    try { await api(`/tournaments/${id}/editors`, { method: 'POST', key: k, body: JSON.stringify({ kind, ...(kind === 'admin' ? { username: v } : { handle: v }), perms: pm }) }); setName(''); toast.ok(x('تمت الإضافة بنجاح')); load(); }
    catch (e) { fail(e); }
    setBusy(false);
  }
  async function setPerms(r: TEd, perms: string[]) {
    if (!perms.length) { toast.err(x(T_ERR.no_perms)); return; }
    setRows((o) => (o ?? []).map((q) => (q.kind === r.kind && q.id === r.id ? { ...q, perms } : q)));
    try { await api(`/tournaments/${id}/editors`, { method: 'PUT', key: k, body: JSON.stringify({ kind: r.kind, id: r.id, perms }) }); } catch (e) { fail(e); load(); }
  }
  async function remove(r: TEd) {
    if (!window.confirm(x('إزالة هذا المحرر من البطولة؟'))) return;
    try { await api(`/tournaments/${id}/editors`, { method: 'DELETE', key: k, body: JSON.stringify({ kind: r.kind, id: r.id }) }); toast.ok(x('تم الحذف بنجاح')); load(); } catch (e) { fail(e); }
  }
  const boxes = (kd: 'admin' | 'user', value: string[], on: (v: string[]) => void) => (
    <div className="flex flex-wrap gap-x-4 gap-y-1.5">
      {keysFor(kd).map((q) => <label key={q} className="flex items-center gap-2 text-[.88rem]"><input type="checkbox" className="h-4 w-4" checked={value.includes(q)} onChange={() => on(toggle(value, q))} />{x(T_LABEL[q])}</label>)}
    </div>
  );
  return (
    <div className="grid gap-4 rounded-2xl border p-4" style={{ background: 'var(--glass)', borderColor: 'var(--glass-b)' }}>
      <div>
        <b className="text-[1.05rem]">{x('المحررون')}</b>
        <p className="mt-1 text-[.86rem]" style={{ color: 'var(--muted)' }}>{x('أضف أدمن آخر أو عضواً من الموقع ليعمل معك على هذه البطولة، وحدد له الصلاحيات بالـ check. النشر والحذف وإضافة المحررين لك وحدك.')}</p>
      </div>
      {migrate && <p role="alert" className="text-[.88rem]" style={{ color: '#ffb02e' }}>{x(T_ERR.migrate)}</p>}
      {rows && rows.length === 0 && !migrate && <p className="text-[.88rem]" style={{ color: 'var(--muted)' }}>{x('لم يُضف أحد بعد.')}</p>}
      <div className="grid gap-2.5">
        {(rows ?? []).map((r) => (
          <div key={`${r.kind}:${r.id}`} className="grid gap-2 rounded-xl border p-3" style={bd}>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={r.kind === 'admin' ? 'blue' : 'gray'}>{x(r.kind === 'admin' ? 'أدمن' : 'عضو')}</Badge>
              <b dir="ltr" className="min-w-0 break-all">{r.label}</b>
              <button type="button" className={`${btnG} ms-auto`} style={{ ...bd, color: '#ff6b7a' }} onClick={() => { void remove(r); }}>{x('إزالة')}</button>
            </div>
            {boxes(r.kind, r.perms, (v) => { void setPerms(r, v); })}
          </div>
        ))}
      </div>
      {(rows?.length ?? 0) < max && (
        <div className="grid gap-3 border-t pt-4" style={bd}>
          <b>{x('إضافة محرر')}</b>
          <div className="grid gap-3 sm:grid-cols-[10rem_1fr]">
            <select aria-label={x('النوع')} className={sel} style={bd} value={kind} onChange={(e) => { const kd = e.target.value === 'user' ? 'user' : 'admin'; setKind(kd); setPm(kd === 'admin' ? ['tree', 'info'] : ['tree']); }}>
              <option value="admin">{x('أدمن')}</option><option value="user">{x('عضو من الموقع')}</option>
            </select>
            <input dir="ltr" className={inp} style={bd} value={name} placeholder={kind === 'admin' ? 'admin_username' : '@username'} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void add(); } }} />
          </div>
          {boxes(kind, pm, setPm)}
          {kind === 'user' && <p className="text-[.82rem]" style={{ color: 'var(--muted)' }}>{x('العضو يفتح البطولة من أداة المنظمين في الموقع (الشجرة ورابط التسجيل والمسجلون فقط). معلومات البطولة تبقى هنا.')}</p>}
          <div><button type="button" className={btnP} style={gradBtn} disabled={busy} onClick={() => { void add(); }}>{x('إضافة')}</button></div>
        </div>
      )}
    </div>
  );
}

/** The tournaments the owner added this admin to: opens the usual tournament screen with only what he was given. */
type SharedT = Adm<Tournament> & { scope: string[] };
function SharedTab({ k, rows, reload, onAuthFail }: { k: string; rows: SharedT[]; reload: () => void; onAuthFail: () => void }) {
  const { lang, x } = useX();
  const [open, setOpen] = useState<string | null>(null);
  const cur = rows.find((r) => r.id === open);
  if (cur) return <BracketAdmin key={cur.id} t0={cur} scope={cur.scope} k={k} onClose={() => setOpen(null)} onAuthFail={onAuthFail} onSaved={reload} />;
  const now = Date.now();
  return (
    <div>
      <PageHead refresh={reload} title={`${x('بطولات مشتركة معي')} (${rows.length})`} sub={x('بطولات أضافك المشرف الرئيسي للتحرير فيها')} />
      <div className="flex flex-col gap-2.5">
        {rows.length === 0 && <Card className="p-4 text-[.9rem]"><span style={{ color: 'var(--muted)' }}>{x('لم تُضف إلى أي بطولة بعد.')}</span></Card>}
        {rows.map((r) => {
          const st = statusOf(r, now);
          return (
            <Card key={r.id} className="flex flex-wrap items-center justify-between gap-4 p-4">
              <div className="w-full min-w-0 sm:w-auto sm:flex-1">
                <div className="flex flex-wrap items-center gap-2"><b className="w-full break-words text-[1.02rem] leading-snug">{r.name[lang] || r.name.ar || r.name.en}</b><Badge tone={ST_TONE[st]}>{x(ST_AR[st])}</Badge></div>
                <div className="mt-1.5 text-[.82rem]" style={{ color: 'var(--muted)' }}><time dateTime={r.startsAt}>{niceWhen(r.startsAt, lang)}</time></div>
                <div className="mt-2 flex flex-wrap gap-1.5">{r.scope.map((q) => <Badge key={q} tone="gray">{x(T_LABEL[q] ?? q)}</Badge>)}</div>
              </div>
              <button type="button" className={btnP} style={gradBtn} onClick={() => setOpen(r.id)}>{x('فتح')}</button>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

/* ---------- Bracket + live stream (per tournament) ---------- */
/** `scope` = what an admin who was only added to this tournament may do (tree, info, join, regs); left out = an admin who may edit tournaments in general (everything). */
function BracketAdmin({ t0, k, onClose, onAuthFail, onSaved, scope }: { t0: Adm<Tournament>; k: string; onClose: () => void; onAuthFail: () => void; onSaved: () => void; scope?: string[] }) {
  const { lang, x } = useX();
  const toast = useToast();
  const isOwner = useOwner();
  const has = (p: string) => !scope || scope.includes(p);
  const canTree = has('tree'), canInfo = has('info'), canJoin = has('join'), canRegs = has('regs');
  const [br, setBr] = useState<Bracket | null>(t0.bracket ?? null);
  const [dirty, setDirty] = useState(false);
  const [fmt, setFmt] = useState<BFormat>(t0.bracket?.format ?? 'single');
  const [lo, setLo] = useState(t0.bracket ? loOf(t0.bracket) : fmtInit());
  const [tf, setTf] = useState<Adm<Tournament>>({ ...t0, winner: t0.winner ?? { ar: '', en: '' }, registerUrl: '', image: t0.image ?? '', winnerMembers: t0.winnerMembers ?? [] }); // the tournament's own info (closed card)
  const [infoBusy, setInfoBusy] = useState(false);
  const savedChamp = useRef(!!(t0.bracket && champion(t0.bracket) !== null)); // did the last saved bracket already have a champion
  const tfNow = tf;
  const url = t0.streamUrl ?? ''; // the stream section was removed from the screen: keep whatever is already saved
  const live = !!t0.streamLive;
  const ver = useRef(0); // bumps on every edit, so a save that ends late never marks newer edits as saved
  const seenRev = useRef(playersRev(t0.bracket)); // who was in the tree the last time this page looked at the saved copy
  const failed = useRef(-1);
  const fresh = useRef(false); // just created: saved at once, not after the usual short wait
  const typing = useRef(false); // the stream link is being typed: don't autosave half a link (use the save button)
  const hist = useBracketHistory<Bracket>();
  const upd = (b: Bracket | null) => { if (!canTree) { toast.err(x('ليس لديك صلاحية لهذا الإجراء')); return; } if (br) hist.record(br); ver.current += 1; typing.current = false; setBr(b); setDirty(true); };
  const applyHist = (b: Bracket | undefined) => { if (!b || !canTree) return; ver.current += 1; typing.current = false; setBr(b); setDirty(true); };
  const doUndo = () => { if (br) applyHist(hist.undo(br)); };
  const doRedo = () => { if (br) applyHist(hist.redo(br)); };
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (!(e.ctrlKey || e.metaKey) || (k !== 'z' && k !== 'y')) return;
      if ((e.target as HTMLElement | null)?.closest('input,textarea,select,[contenteditable]')) return;
      e.preventDefault();
      if (k === 'y' || e.shiftKey) doRedo(); else doUndo();
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  });

  // a tournament with no tree yet opens straight on an empty one (players come from the registrants or by hand)
  useEffect(() => {
    if (br) return;
    if (!canTree) { setBr(buildBracket(fmt, [], hasOpts(fmt) ? toOpts(fmt, lo, 0) : undefined, lo)); return; } // nothing to save: only shown
    fresh.current = true;
    upd(buildBracket(fmt, [], hasOpts(fmt) ? toOpts(fmt, lo, 0) : undefined, lo));
  }, [br === null]); // eslint-disable-line react-hooks/exhaustive-deps
  /** Changes the format / settings: the players stay, the matches are redrawn (a random draw if ticked). */
  function applyFmt() {
    if (!br) return;
    if (hasResults(br) && !window.confirm(x('تغيير النظام يمسح النتائج الحالية. متأكد؟'))) return;
    const list = br.players;
    if (fmt === 'rr' && list.length > MAX_RR) { toast.err(`${x('أقصى عدد لاعبين')} ${MAX_RR}`); return; }
    const opts = hasOpts(fmt) ? toOpts(fmt, lo, list.length) : undefined;
    const nb0 = setOrg(buildBracket(fmt, list, opts, { ...lo, place: !!br.place }), br.org ?? '');
    const nb1 = br.third && fmt === 'single' && canThird(nb0) ? setThird(nb0, true) : nb0;
    const nb = br.place && (fmt === 'single' || fmt === 'double') && list.length >= 2 ? { ...setPlace(nb1, true, lo.placeTo), place: true as const } : nb1;
    upd({ ...nb, ...(br.bench ? { bench: br.bench } : {}), ...(br.auto === false ? { auto: false as const } : {}) });
  }
  async function saveInfo(next?: Adm<Tournament>) {
    const tf = next ?? tfNow;
    if (!tf.name.ar.trim()) { toast.err(x('اكتب اسم البطولة أولاً')); return; }
    setInfoBusy(true);
    try {
      let body = tf;
      // the seat counter moves by itself with every sign-up, and the winner is set by the bracket's champion: keep the live values unless they were edited here
      const sameW = JSON.stringify(tf.winner ?? null) === JSON.stringify(t0.winner ?? { ar: '', en: '' }) || (!tf.winner?.ar && !tf.winner?.en && !t0.winner);
      if (tf.slots.filled === t0.slots.filled || sameW) {
        try {
          const cur = (await api<Adm<Tournament>[]>('/tournaments', { key: k })).find((q) => q.id === t0.id);
          if (cur) body = { ...tf, slots: tf.slots.filled === t0.slots.filled ? { ...tf.slots, filled: cur.slots.filled } : tf.slots, ...(sameW ? { winner: cur.winner ?? { ar: '', en: '' }, winnerMembers: cur.winnerMembers ?? [] } : {}), ...(tf.endsAt === t0.endsAt ? { endsAt: cur.endsAt } : {}) };
        } catch { /* keep as is */ }
      }
      await api(`/tournaments/${t0.id}`, { method: 'PUT', body: JSON.stringify(body), key: k });
      toast.ok(x('تم التحديث بنجاح')); onSaved();
    } catch (err) { if ((err as Error).message === '401') onAuthFail(); else toast.err(why(err, x('تحقق من الاسم وتاريخ البداية'))); }
    setInfoBusy(false);
  }
  const rename = async (i: number, v: string) => {
    if (!br) return;
    if (hasName(br, v, i)) { toast.err(x('هذا الاسم مستخدم عند لاعب آخر')); return; }
    const old = br.players[i], nv = v.slice(0, 80);
    // the same person in the registrants list gets the new name too (site tournaments only: a community tournament's list belongs to its organiser); the registration form's rules apply first
    if (!t0.community && canRegs && old && nameKey(old) !== nameKey(nv) && nv.trim()) {
      try { await api(`/tournaments/${t0.id}/regname`, { method: 'PUT', key: k, body: JSON.stringify({ from: old, name: nv }) }); loadRegsRef.current(); }
      catch (e) {
        const d = (e as Error & { detail?: string }).detail ?? '';
        const msg: Record<string, string> = { bad_id: x('اكتب المعرّف بالإنجليزي (حروف وأرقام و _ فقط)'), duplicate: x('هذا المعرّف مسجّل بالفعل في البطولة'), duplicate_members: x('معرّف مكرر في الفريق'), required: x('الفريق يحتاج معرّفين على الأقل، افصل بينهم بـ |') };
        if (msg[d]) { toast.err(msg[d]); return; }
      }
    }
    upd({ ...br, players: br.players.map((p, j) => (j === i ? nv : p)) });
  };
  const loadRegsRef = useRef<() => void>(() => undefined);
  /** a person renamed in the registrants list: the same name inside the bracket (and the "out of the bracket" list) changes too */
  function renameByName(from: string, to: string) {
    if (!br) return;
    const kk = nameKey(from), i = br.players.findIndex((p) => nameKey(p) === kk), inBench = !!br.bench?.some((b) => nameKey(b) === kk);
    if (i < 0 && !inBench) return;
    upd({ ...br, ...(i >= 0 ? { players: br.players.map((p, j) => (j === i ? to.slice(0, 80) : p)) } : {}), ...(inBench ? { bench: (br.bench ?? []).map((b) => (nameKey(b) === kk ? to.slice(0, 80) : b)) } : {}) });
  }
  async function replaceReg(r: RegRow, v: { platoId: string; teamName: string; members: string; keep?: boolean }): Promise<string | void> {
    const old = regName(r);
    try {
      const res = await api<{ name?: string }>(`/tournaments/${t0.id}/regname`, { method: 'PUT', key: k, body: JSON.stringify({ op: v.keep ? 'edit' : 'replace', src: r.src === 'join' ? 'j' : 'r', rid: r.id, ...v }) });
      renameByName(old, res.name || v.teamName || v.platoId);
      loadRegsRef.current();
    } catch (e) { return (e as Error & { detail?: string }).detail ?? 'fail'; }
  }
  async function renameReg(r: RegRow, name: string): Promise<string | void> {
    const old = regName(r);
    if (r.src !== 'manual') {
      try { await api(`/tournaments/${t0.id}/regname`, { method: 'PUT', key: k, body: JSON.stringify({ src: r.src === 'join' ? 'j' : 'r', rid: r.id, name }) }); }
      catch (e) { const d = (e as Error & { detail?: string }).detail ?? ''; return d === 'bad_id' ? x('اكتب المعرّف بالإنجليزي (حروف وأرقام و _ فقط)') : d === 'duplicate_members' ? x('معرّف مكرر في الفريق') : d.startsWith('duplicate') ? x('هذا المعرّف مسجّل بالفعل في البطولة') : x('تعذّر حفظ الاسم'); }
    }
    renameByName(old, name);
    loadRegsRef.current();
  }
  const [regs, setRegs] = useState<Reg[]>([]);
  const [jr, setJr] = useState<RegRow[]>([]); // people who signed up through the registration link
  const loadRegs = useCallback(() => {
    // an admin who was only added to this tournament reads its own list; the dashboard's list is for who may view registrations
    if (!scope) api<Reg[]>('/registrations', { key: k }).then((r) => setRegs(r.filter((q) => q.tournament_id === t0.id))).catch(() => undefined);
    else if (canRegs) api<Reg[]>(`/tournaments/${t0.id}/regs`, { key: k }).then(setRegs).catch(() => undefined);
    if (canRegs) api<{ signups?: RegRow[] }>(`/tournaments/${t0.id}/join`, { key: k }).then((r) => setJr((r.signups ?? []).map((q) => ({ ...q, src: 'join' as const })))).catch(() => undefined);
  }, [k, t0.id]);
  loadRegsRef.current = loadRegs;
  useEffect(() => { loadRegs(); const t = window.setInterval(() => { if (document.visibilityState === 'visible') loadRegs(); }, 30000); return () => window.clearInterval(t); }, [loadRegs]);
  // new registrants go straight into the bracket (same as the organiser tool)
  const autoOn = canTree && !!br && br.auto !== false && !hasResults(br);
  useEffect(() => { if (autoOn && !(br && hasResults(br))) autoAddNew(t0.id, 'reg', regs, br?.players ?? [], addToBracket); }, [regs, autoOn]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (autoOn && !(br && hasResults(br))) autoAddNew(t0.id, 'join', jr, br?.players ?? [], addToBracket); }, [jr, autoOn]); // eslint-disable-line react-hooks/exhaustive-deps
  const allRegs: RegRow[] = [...jr, ...regs].sort((a, b) => (a.created_at ?? '').localeCompare(b.created_at ?? '')).filter((r, i, a) => a.findIndex((q) => nameKey(regName(q)) === nameKey(regName(r))) === i); // one line per name even if he came in twice (older sign-ups)
  function addToBracket(add: string[]) {
    const have = new Set((br?.players ?? []).map((p) => p.trim().toLowerCase()));
    if (!add.some((n) => n.trim() && !have.has(n.trim().toLowerCase()))) return;
    if (!br) { upd(addPlayers(buildBracket(fmt, [], hasOpts(fmt) ? toOpts(fmt, lo, 0) : undefined, lo), add)); return; }
    if (br.format === 'rr' && br.players.length + add.length > MAX_RR) { toast.err(`${x('أقصى عدد لاعبين')} ${MAX_RR}`); return; }
    if (hasResults(br) && !window.confirm(x('إضافة لاعبين بعد بدء المباريات تمسح النتائج الحالية (ويمكنك التراجع). هل أنت متأكد؟'))) return;
    upd(setBench(addPlayers(br, add), (br.bench ?? []).filter((b) => !add.some((a) => nameKey(a) === nameKey(b)))));
  }
  /** Two names traded places in the Registrants list: their seats in the tree trade places (after results the bracket is redrawn and the results are cleared: ask first). */
  function reorderPlayers(a: string, b: string) {
    if (!br) return;
    const i = br.players.findIndex((p) => nameKey(p) === nameKey(a)), j = br.players.findIndex((p) => nameKey(p) === nameKey(b));
    if (i < 0 || j < 0 || i === j) return;
    if (hasResults(br) && !window.confirm(x('تغيير الأماكن بعد بدء المباريات يمسح النتائج الحالية (ويمكنك التراجع). هل أنت متأكد؟'))) return;
    upd(swapPlayers(br, i, j));
  }
  /** keep = a player added by hand: he stays in the registrants list (with +) after leaving the bracket. */
  function removeFromBracket(name: string, keep = false) {
    if (!br) return;
    if (br.players.some((p) => nameKey(p) === nameKey(name)) && hasResults(br) && !window.confirm(x('إزالة لاعب بعد بدء المباريات تمسح النتائج الحالية (ويمكنك التراجع). هل أنت متأكد؟'))) return;
    const bench = (br.bench ?? []).filter((b) => nameKey(b) !== nameKey(name));
    if (keep) bench.push(name);
    upd(setBench(removePlayer(br, name), bench));
  }
  /** Everybody out of the bracket; the players added by hand stay in the list. */
  function removeAllFromBracket(keep: string[]) {
    if (!br || !br.players.length) return;
    let b = br; for (const p of [...br.players]) b = removePlayer(b, p);
    const bench = [...(br.bench ?? [])]; for (const q of keep) if (!bench.some((z) => nameKey(z) === nameKey(q))) bench.push(q);
    upd(setBench(b, bench));
  }
  async function save(auto = false) {
    const sent = ver.current;
    try {
      const cw = br ? champion(br) : null; // the champion becomes the tournament's winner and ends it; '' only when a champion that was saved before is now undone
      const champ = cw !== null && br ? br.players[cw] ?? '' : savedChamp.current ? '' : undefined;
      const sv = await api<{ bracket?: Bracket }>(`/tournaments/${t0.id}/bracket`, { method: 'PUT', body: JSON.stringify({ bracket: br, streamUrl: url, streamLive: live, base: seenRev.current, ...(champ !== undefined ? { champion: champ } : {}) }), key: k });
      const kept = sv?.bracket && ver.current === sent ? sv.bracket : null; // somebody registered while this page was open: the server kept them in the tree
      seenRev.current = playersRev(kept ?? br);
      if (kept) setBr(kept);
      savedChamp.current = !!champ;
      commitAutoAdds(t0.id);
      if (ver.current === sent) setDirty(false);
      if (!auto) toast.ok(x('تم حفظ القرعة'));
      onSaved();
    } catch (err) { failed.current = sent; if ((err as Error).message === '401') onAuthFail(); else toast.err(why(err, x('تعذّر تنفيذ العملية'))); }
  }
  // a final that was decided before the winner sync existed: write the winner + end the tournament once when it is opened
  useEffect(() => { if (canTree && br && champion(br) !== null && !t0.winner?.ar && !t0.winner?.en) void save(true); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // changes save themselves ~1.5 s after the last edit
  useEffect(() => {
    if (!dirty || !br || typing.current || failed.current === ver.current) return undefined;
    const wait = fresh.current ? 0 : 1500; fresh.current = false;
    const h = window.setTimeout(() => { void save(true); }, wait);
    return () => window.clearTimeout(h);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dirty, br, url, live]);

  // people who register while this page is open are put in the tree by the server: pick them up (only while nothing here is unsaved)
  const liveSt = useRef({ dirty: false }); liveSt.current = { dirty };
  useEffect(() => {
    if (!canTree) return undefined;
    let stop = false;
    const tick = async () => {
      if (document.hidden || liveSt.current.dirty) return;
      const seen = ver.current;
      try {
        const r = await api<{ bracket: Bracket | null; rev: string }>(`/tournaments/${t0.id}/bracket`, { key: k });
        if (stop || !r.bracket || !r.rev || r.rev === seenRev.current || liveSt.current.dirty || ver.current !== seen) return;
        seenRev.current = r.rev; setBr(r.bracket); loadRegsRef.current();
      } catch { /* offline: try again next time */ }
    };
    const h = window.setInterval(() => { void tick(); }, 10000);
    return () => { stop = true; window.clearInterval(h); };
  }, [t0.id, canTree]); // eslint-disable-line react-hooks/exhaustive-deps
  const champ = br ? champion(br) : null;
  const regsBlock = (allRegs.length > 0 || (br?.players.length ?? 0) > 0 || (br?.bench?.length ?? 0) > 0) && (() => {
          const have = new Set(allRegs.map((r) => nameKey(regName(r))));
          const count = allRegs.length + (br?.players ?? []).filter((p) => !have.has(nameKey(p))).length + (br?.bench ?? []).filter((p) => !have.has(nameKey(p))).length;
          return (
            <><Fold title={`${x('إدارة المسجلين')} · ${count}`}>
              <RegistrantsPanel onReorder={br && br.format !== 'ffa' && br.format !== 'groups' ? reorderPlayers : undefined} lang={lang === 'en' ? 'en' : 'ar'} regs={allRegs} players={br?.players ?? []} onAdd={addToBracket} onUnadd={br ? removeFromBracket : undefined} onUnaddAll={br ? removeAllFromBracket : undefined} bench={br?.bench} autoOn={br ? br.auto !== false : true} onAuto={br ? (on) => upd(setAuto(br, on)) : undefined} onRefresh={loadRegs} onRename={t0.community ? undefined : renameReg} onReplace={t0.community ? undefined : replaceReg} onDelete={(r) => { void api(r.src === 'join' ? `/tournaments/${t0.id}/join?rid=${r.id}` : `/registrations/${r.id}`, { method: 'DELETE', key: k }).then(loadRegs).catch(() => undefined); }} />
            </Fold>
            {!scope && <RegCleanup lang={lang === 'en' ? 'en' : 'ar'} admin={{ key: k, tid: t0.id }} />}
          </>
          );
        })();
  useEffect(() => { window.scrollTo(0, 0); }, []);
  const goBack = async () => { if (dirty && br) await save(true); onClose(); };
  type SecK = 'tree' | 'info' | 'join' | 'regs' | 'editors';
  const secs: { k: SecK; label: string }[] = [
    ...(canTree ? [{ k: 'tree' as const, label: x('الشجرة') }] : []),
    ...(canInfo || canTree ? [{ k: 'info' as const, label: canInfo ? x('معلومات البطولة') : x('نظام القرعة') }] : []),
    ...(canJoin ? [{ k: 'join' as const, label: x('رابط التسجيل') }] : []),
    ...(canRegs ? [{ k: 'regs' as const, label: x('المسجّلون') }] : []),
    ...(isOwner && !scope && !t0.community ? [{ k: 'editors' as const, label: x('المحررون') }] : []),
  ];
  const [sec, setSec] = useState<SecK>(secs[0]?.k ?? 'tree');
  const [secOpen, setSecOpen] = useState(false);
  const adTheme = useContext(AdCtx).theme; // the bracket's own light/dark colours follow the dashboard's theme
  const wide = useMedia('(min-width:1024px)'); // the tool's layout: two columns on a wide screen, the publish switch moves into the tournament card on a phone
  const backRef = useRef(goBack); backRef.current = goBack;
  useEffect(() => {
    if (!br) return undefined;
    setSectionNav({ tabs: secs.map((q) => ({ k: q.k, label: q.label })), active: sec, pick: (k) => setSec(k as typeof sec), back: () => { void backRef.current(); }, backLabel: x('البطولات') });
    return () => clearSectionNav();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sec, lang, !!br]);

  return (
    <div className="st-page st-wide" data-st={adTheme}>
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <button type="button" className={btnG} style={bd} onClick={() => { void goBack(); }}>{lang === 'en' ? '← ' : '→ '}{x('البطولات')}</button>
        <h2 className="min-w-0 flex-1 truncate text-[1.3rem] font-extrabold">{tf.name[lang] || tf.name.ar || tf.name.en}</h2>
        {dirty && <span className="text-[.82rem]" style={{ color: '#ffb02e' }}>{x('لم تُحفظ التعديلات بعد')}</span>}
      </div>
      <div className="grid min-w-0 grid-cols-1 gap-6 [&>*]:min-w-0">
        {br && (
          <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3 md:gap-4">
            <div className="st-secsel lg:hidden">
              <button type="button" className="st-secbtn" aria-haspopup="listbox" aria-expanded={secOpen} onClick={() => setSecOpen((o) => !o)}><span>{secs.find((q) => q.k === sec)?.label}</span><span className="st-chev" aria-hidden><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" style={{ transform: secOpen ? 'rotate(180deg)' : 'none', transition: 'transform .2s' }}><path d="m6 9 6 6 6-6" /></svg></span></button>
              {secOpen && <>
                <button type="button" className="st-secbd" aria-label={x('إغلاق')} onClick={() => setSecOpen(false)} />
                <div className="st-secmenu" role="listbox">{secs.map((q) => <button key={q.k} type="button" role="option" aria-selected={sec === q.k} className={sec === q.k ? 'on' : ''} onClick={() => { setSec(q.k); setSecOpen(false); }}>{q.label}</button>)}</div>
              </>}
            </div>
            {sec === 'tree' && canTree && (
              <>
                <div className="hc-grid">
                  <BracketHeadCard bracket={{ ...br, info: { ...(tf.gameId ? { gameId: tf.gameId } : {}), ...(tf.startsAt ? { startsAt: tf.startsAt } : {}) } }} title={tf.name[lang] || tf.name.ar || tf.name.en} ownerName="Plato AR" formatLabel={({ single: x('خروج المغلوب (فردي)'), double: x('خروج مزدوج'), rr: x('دوري (كل لاعب ضد الكل)'), swiss: x('سويسري'), groups: x('مجموعات ثم إقصائيات'), ffa: x('لوحة صدارة (الكل ضد الكل)') } as Record<BFormat, string>)[br.format]} lang={lang === 'en' ? 'en' : 'ar'} foot={!wide && !scope ? <PublishToggle on={tf.published !== false} busy={infoBusy} onChange={(v) => { const n = { ...tf, published: v }; setTf(n); void saveInfo(n); }} /> : undefined} />
                  <FlatFold.Provider value={wide}>{/* wide screens: the card is always open and as tall as the tournament card, like the tool */}
                  <Fold title={x('إضافة لاعبين')} style={{ background: 'var(--glass)', borderColor: 'var(--glass-b)' }} defaultOpen>
                    <AddPlayerBar lang={lang === 'en' ? 'en' : 'ar'} onAdd={addToBracket} existing={br?.players ?? []} />
                    {wide && !scope && <PublishToggle on={tf.published !== false} busy={infoBusy} onChange={(v) => { const n = { ...tf, published: v }; setTf(n); void saveInfo(n); }} />}
                  </Fold>
                  </FlatFold.Provider>
                </div>
            <div className="flex flex-wrap items-center justify-between gap-3"><b>{isLeague(br) || br.format === 'groups' ? x('اكتب النتيجة في كل مباراة والترتيب يتحدث تلقائياً') : br.format === 'ffa' ? x('اكتب الأرقام في كل جولة والترتيب يتحدث تلقائياً') : x('اضغط على اسم الفائز في كل مباراة')}</b>{champ !== null && <Badge tone="green"><TrophyIcon className="me-1 inline h-3.5 w-3.5 align-[-2px]" />{br.players[champ]}</Badge>}</div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <BracketActions undo={{ onUndo: doUndo, onRedo: doRedo, canUndo: hist.canUndo, canRedo: hist.canRedo }} bracket={br} title={tf.name[lang] || tf.name.ar || tf.name.en} url={siteUrl(viewPath(t0.community?.bracketId ?? t0.id))} exportId={t0.community?.bracketId ?? t0.id} exportTheme={document.documentElement.dataset.hero === 'day' ? 'light' : 'dark'} beforeExport={dirty ? () => save(true) : undefined} onShuffle={() => { if (hasResults(br) && !window.confirm(x('خلط الأماكن يمسح النتائج الحالية (ويمكنك التراجع). متأكد؟'))) return; upd(reshuffle(br)); }} />
                </div>
                <div className="st-stage"><div className="st-brcard rounded-2xl border p-3" style={{ background: 'var(--glass)', borderColor: 'var(--glass-b)' }}><BracketView bracket={br} onApply={upd} canRename onChange={upd} onRename={(i, v) => { if (hasName(br, v, i)) { toast.err(x('هذا الاسم مستخدم عند لاعب آخر')); return; } upd(renamePlayer(br, i, v)); }} onSwap={br.format === 'single' || br.format === 'double' ? (a, b) => { const nb = swapSeats(br, a, b); if (nb) upd(nb); } : undefined} /></div></div>
              </>
            )}
            {sec === 'info' && (canInfo || canTree) && (
            <div className="grid gap-3 rounded-2xl border p-4" style={{ background: 'var(--glass)', borderColor: 'var(--glass-b)' }}>
              {canInfo && <>
              <b className="text-[1.05rem]">{x('معلومات البطولة')}</b>
              <TournamentFields f={tf} setF={setTf} k={k} hidePublish onImage={(v) => { const n = { ...tf, image: v, imagePos: '' }; setTf(n); void saveInfo(n); }} noTier={!!scope} />
              <div><button type="button" className={btnP} style={gradBtn} disabled={infoBusy} onClick={() => { void saveInfo(); }}>{x('حفظ معلومات البطولة')}</button></div>
              </>}
              {canTree && <div className="grid gap-3 border-t pt-4" style={canInfo ? bd : { ...bd, borderTopWidth: 0, paddingTop: 0 }}>
                <b>{x('نظام القرعة')}</b>
                <Field label={x('نظام القرعة')}><select className={selCls} style={bd} value={fmt} onChange={(e) => setFmt(e.target.value as BFormat)}><option value="single">{x('خروج المغلوب (فردي)')}</option><option value="double">{x('خروج مزدوج')}</option><option value="rr">{x('دوري (كل لاعب ضد الكل)')}</option><option value="swiss">{x('سويسري')}</option><option value="groups">{x('مجموعات ثم إقصائيات')}</option><option value="ffa">{x('لوحة صدارة (الكل ضد الكل)')}</option></select></Field>
                <FormatOpts fmt={fmt} value={lo} onChange={setLo} lang={lang} inpCls={inp} style={bd} border={bd} players={br.players.length} />
                {br.format === 'single' && <label className="flex items-center gap-2.5 text-[.9rem]" style={canThird(br) && !br.place ? undefined : { opacity: .55 }}><input type="checkbox" className="h-4 w-4" disabled={!canThird(br) || !!br.place} checked={!!br.third} onChange={(e) => upd(setThird(br, e.target.checked))} />{x('مباراة المركز الثالث')}</label>}
                {(br.format === 'single' || br.format === 'double') && <label className="flex items-center gap-2.5 text-[.9rem]" style={canPlace(br) || br.place ? undefined : { opacity: .55 }}><input type="checkbox" className="h-4 w-4" disabled={!canPlace(br) && !br.place} checked={!!br.place} onChange={(e) => { setLo({ ...lo, place: e.target.checked }); upd(e.target.checked ? { ...setPlace(br, true, lo.placeTo), place: true as const } : setPlace(br, false)); }} />{x('مباريات تحديد المراكز')}</label>}
                {br.place && (br.format === 'single' || br.format === 'double') && (() => { const mx = Math.max(4, Math.min(16, 2 ** Math.ceil(Math.log2(Math.max(br.players.length, 8))))); return <Field label={x('تحديد المراكز حتى')}><select className={selCls} style={bd} value={Math.min(br.placeTo ?? 16, mx)} onChange={(e) => { const n = +e.target.value; setLo({ ...lo, placeTo: n }); upd({ ...setPlace(br, true, n), place: true as const }); }}>{Array.from({ length: mx - 2 }, (_, i) => i + 3).map((n) => <option key={n} value={n}>{lang === 'en' ? `${n}${n === 3 ? 'rd' : 'th'} place` : `المركز ${n}`}</option>)}</select></Field>; })()}
                <div><button type="button" className={btnG} style={bd} onClick={applyFmt}>{x('تطبيق النظام')}</button></div>
              </div>}
            </div>
            )}
            {sec === 'join' && canJoin && (
              <FlatFold.Provider value>
            {!tf.community && <RegDescription id={t0.id} k={k} />}
            <JoinPanel onCover={(u, pos) => setTf((o) => ((o.image ?? '') === u ? o : { ...o, image: u, imagePos: pos ?? '' }))} id={t0.id} lang={lang === 'en' ? 'en' : 'ar'} link={siteUrl(joinPath(t0.community?.bracketId ?? t0.id))} autoOn={br.auto !== false} onAuto={(on) => upd(setAuto(br, on))} admin={{ k }} readOnly={!!tf.community} title={tf.name.ar || tf.name.en} org={tf.community?.organizer ?? ''} />
              </FlatFold.Provider>
            )}
            {sec === 'regs' && canRegs && <FlatFold.Provider value>{regsBlock}</FlatFold.Provider>}
            {sec === 'editors' && isOwner && !scope && <TournamentEditors id={t0.id} k={k} onAuthFail={onAuthFail} />}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3 border-t pt-4" style={bd}>
          {canTree && <button type="button" className={btnP} style={gradBtn} onClick={() => { void save(); }}>{x('حفظ القرعة')}</button>}
          {canTree && br && <button type="button" className={btnG} style={{ ...bd, color: '#ff6b7a' }} onClick={() => { if (window.confirm(x('حذف القرعة وإعادة البدء؟'))) { upd(null); } }}>{x('حذف القرعة')}</button>}
          <button type="button" className={btnG} style={bd} onClick={onClose}>{x('إلغاء')}</button>
          {dirty && <span className="text-[.82rem]" style={{ color: '#ffb02e' }}>{x('لم تُحفظ التعديلات بعد')}</span>}
        </div>
      </div>
    </div>
  );
}

function TournamentsTab({ k, onAuthFail }: { k: string; onAuthFail: () => void }) {
  const can = useCan();
  const { lang, x } = useX();
  const GAMES = useGames();
  const [rows, setRows] = useState<Adm<Tournament>[]>([]);
  const [f, setF] = useState<Adm<Tournament> | null>(null);
  const [brT, setBrT] = useState<Adm<Tournament> | null>(null);
  const [creating, setCreating] = useState(false);
  const toast = useToast();
  const load = useCallback(() => { api<Adm<Tournament>[]>('/tournaments', { key: k }).then((r) => setRows(r.filter((t) => !hiddenByOrganizer(t)))).catch(() => toast.err(x('تعذّر تحميل البطولات'))); }, [k]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(load, [load]);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!f) return;
    if (!f.id && !f.name.ar.trim()) { toast.err(x('اكتب اسم البطولة أولاً')); return; }
    try {
      const r = await api<{ id?: string }>(f.id ? `/tournaments/${f.id}` : '/tournaments', { method: f.id ? 'PUT' : 'POST', body: JSON.stringify(f), key: k });
      setF(null); toast.ok(x(f.id ? 'تم التحديث بنجاح' : 'تمت الإضافة بنجاح'));
      if (!f.id && r?.id) {
        // a new tournament goes straight to its bracket page
        const list = await api<Adm<Tournament>[]>('/tournaments', { key: k });
        setRows(list);
        const made = list.find((q) => q.id === r.id);
        if (made) { setBrT(made); return; }
      }
      load();
    } catch (err) { if ((err as Error).message === '401') onAuthFail(); else toast.err(why(err, x('تحقق من الاسم وتاريخ البداية'))); }
  }
  async function del(id: string) {
    if (!window.confirm(x('حذف هذه البطولة؟'))) return;
    await api(`/tournaments/${id}`, { method: 'DELETE', key: k }).then(() => toast.ok(x('تم الحذف بنجاح'))).catch(() => toast.err(x('تعذّر تنفيذ العملية')));
    load();
  }
  const now = Date.now();
  const [src, setSrc] = useState<'all' | 'site' | 'users'>('all');
  const srcN = (k: 'all' | 'site' | 'users') => (k === 'all' ? rows.length : rows.filter((r) => (k === 'users') === !!r.community).length);
  const shown = src === 'all' ? rows : rows.filter((r) => (src === 'users') === !!r.community);
  const pendingN = rows.filter((r) => r.community?.review === 'pending').length;

  // the bracket opens as its own page (like the organisers' tool), not as a pop-up
  if (creating) return <AdminNewTournament k={k} onClose={() => { setCreating(false); load(); }} onAuthFail={onAuthFail} onMade={(t) => { setCreating(false); setRows((r) => [t, ...r.filter((q) => q.id !== t.id)]); setBrT(t); }} />;
  if (brT) return <BracketAdmin key={brT.id} t0={brT} k={k} onClose={() => setBrT(null)} onAuthFail={onAuthFail} onSaved={load} />;
  return (
    <div>
      <PageHead refresh={load} title={`${x('البطولات')} (${rows.length})`} sub={x('أضف وعدّل البطولات وعدد المقاعد')} action={can('tournaments', 'add') ? <button className={btnP} style={gradBtn} onClick={() => setCreating(true)}>{x('+ بطولة جديدة')}</button> : undefined} />
      <div className="mb-3 flex flex-wrap gap-2">
        {(['all', 'site', 'users'] as const).map((k) => (
          <button key={k} type="button" aria-pressed={src === k} onClick={() => setSrc(k)} className="rounded-full border px-4 py-1.5 text-[.85rem] font-semibold transition" style={src === k ? { ...gradBtn, color: '#fff', borderColor: 'transparent' } : { borderColor: 'var(--glass-b)', color: 'var(--muted)' }}>{k === 'all' ? x('الكل') : k === 'site' ? x('بطولات Plato AR') : x('بطولات المستخدمين')} ({srcN(k)})</button>
        ))}
      </div>
      <div className="flex flex-col gap-2.5">
        {pendingN > 0 && <Card className="p-3.5 text-[.9rem] font-bold"><span style={{ color: '#ffb02e' }}>{x('طلبات بطولات المستخدمين بانتظار مراجعتك')} ({pendingN})</span></Card>}
        {[...shown].sort((a, b) => Number(b.community?.review === 'pending') - Number(a.community?.review === 'pending')).map((r) => {
          const st = statusOf(r, now);
          const cnt = r.bracket?.players?.length || r.slots.filled; // the players in the saved bracket (same number the site card shows); else the stored count
          const pct = r.slots.total > 0 ? Math.min(100, (cnt / r.slots.total) * 100) : 0;
          return (
            <Card key={r.id} className="flex flex-wrap items-center justify-between gap-4 p-4">
              <div className="w-full min-w-0 sm:w-auto sm:flex-1">
                <div className="flex flex-wrap items-center gap-2"><b className="w-full break-words text-[1.02rem] leading-snug">{r.name[lang] || r.name.ar || r.name.en}</b><Badge tone={ST_TONE[st]}>{x(ST_AR[st])}</Badge>{r.tier === 'major' && <Badge tone="blue">{lang === 'en' ? 'Major' : 'بطولة كبرى'}</Badge>}{r.community?.review === 'pending' && <Badge tone="amber">{x('قيد المراجعة')}</Badge>}{r.community?.review === 'rejected' && <Badge tone="red">{x('مرفوضة')}</Badge>}{r.bracket && st === 'completed' && <Badge tone="gray">{x('قرعة محفوظة')}</Badge>}{r.published === false && (r.community ? <Badge tone="amber">{x('ألغى المنظّم النشر')}</Badge> : <Badge tone="gray">{x('مسودة')}</Badge>)}</div>
                <div className="mt-1.5 text-[.82rem]" style={{ color: 'var(--muted)' }}><time dateTime={r.startsAt}>{niceWhen(r.startsAt, lang)}</time></div>
              </div>
              <div className="w-36">
                <div className="mb-1 flex justify-between text-[.76rem]" style={{ color: 'var(--muted)' }}><span>{x('المقاعد')}</span><span dir="ltr">{r.slots.total > 0 ? `${cnt}/${r.slots.total}` : `${cnt} / ∞`}</span></div>
                <div className="h-1.5 overflow-hidden rounded-full" style={{ background: 'var(--track)' }}><div className="h-full rounded-full" style={{ width: `${pct}%`, background: 'linear-gradient(90deg,#3d7bff,#5b5ff0)' }} /></div>
              </div>
              <div className="flex gap-2">
                <a className={btnG} style={bd} href={siteUrl(viewPath(r.community ? r.community.bracketId : r.id))} target="_blank" rel="noopener noreferrer">{x('فتح القرعة')}</a>
                {can('tournaments', 'edit') && (<button className={btnG} style={bd} title={x('تعديل')} aria-label={x('تعديل')} onClick={() => setBrT(r)}><PenI className="h-4 w-4" /></button>)}
                {can('tournaments', 'delete') && (<button className={btnG} style={{ ...bd, color: '#ff6b7a' }} title={x('حذف')} aria-label={x('حذف')} onClick={() => del(r.id)}><TrashI className="h-4 w-4" /></button>)}
              </div>
              {r.community && <ReviewBox k={k} r={r} can={can('tournaments', 'edit')} onDone={load} />}
            </Card>
          );
        })}
        {!rows.length && <Card className="p-8 text-center"><span style={{ color: 'var(--muted)' }}>{x('لا توجد بطولات بعد.')}</span></Card>}
      </div>

      {f && (
        <Drawer title={x(f.id ? 'تعديل البطولة' : 'بطولة جديدة')} onClose={() => setF(null)}>
          <form onSubmit={save} className="grid gap-4">
            <TournamentFields f={f} setF={setF} k={k} nameOnly={!f.id} />
            <div className="flex gap-3 pt-2"><button className={btnP} style={gradBtn} type="submit">{x(f.id ? 'حفظ' : 'إنشاء البطولة')}</button><button type="button" className={btnG} style={bd} onClick={() => setF(null)}>{x('إلغاء')}</button></div>
          </form>
        </Drawer>
      )}
    </div>
  );
}

/* ---------- Game page content: paragraphs, images, videos (grow with a + button) ---------- */
const MAX_TEXTS = 12, MAX_IMAGES = 24, MAX_VIDEOS = 8, MAX_VIDEO_MB = 50;
const mv = <T,>(a: T[], i: number, d: -1 | 1) => { const j = i + d; if (j < 0 || j >= a.length) return a; const n = [...a]; [n[i], n[j]] = [n[j], n[i]]; return n; };

function ParaCard({ i, n, t, onChange, onMove, onDel }: { i: number; n: number; t: GameDetails['texts'][number]; onChange: (t: GameDetails['texts'][number]) => void; onMove: (d: -1 | 1) => void; onDel: () => void }) {
  const { x } = useX();
  const [titleOn, setTitleOn] = useState(!!(t.title.ar || t.title.en));
  const langs: ['ar' | 'en', string][] = [['ar', x('عربي')], ['en', 'English']];
  return (
    <div className="grid gap-2 rounded-xl border p-3" style={bd}>
      <div className="flex items-center gap-3 text-[.8rem] font-bold" style={{ color: 'var(--muted)' }}>
        <span>{x('فقرة')} {i + 1}</span><span className="flex-1" />
        <button type="button" disabled={i === 0} aria-label="up" onClick={() => onMove(-1)} className="px-1 disabled:opacity-30">↑</button>
        <button type="button" disabled={i === n - 1} aria-label="down" onClick={() => onMove(1)} className="px-1 disabled:opacity-30">↓</button>
        <button type="button" onClick={onDel} style={{ color: '#ff6b7a' }}>{x('حذف')}</button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {langs.map(([l, label]) => (
          <div key={l} className="grid content-start gap-2">
            <span className="text-[.78rem] font-bold" style={{ color: 'var(--muted)' }}>{label}</span>
            {titleOn && <input dir={l === 'en' ? 'ltr' : 'rtl'} className={inp} style={bd} placeholder={x('عنوان الفقرة (اختياري)')} value={t.title[l]} onChange={(e) => onChange({ ...t, title: { ...t.title, [l]: e.target.value } })} />}
            <textarea dir={l === 'en' ? 'ltr' : 'rtl'} rows={4} className={inp} style={bd} placeholder={x('اكتب نص الفقرة هنا…')} value={t.body[l]} onChange={(e) => onChange({ ...t, body: { ...t.body, [l]: e.target.value } })} />
          </div>
        ))}
      </div>
      {!titleOn && <button type="button" className="self-start text-[.8rem] font-semibold" style={{ color: 'var(--muted)' }} onClick={() => setTitleOn(true)}>+ {x('عنوان للفقرة (اختياري)')}</button>}
    </div>
  );
}

function DetailsEditor({ k, value, onChange }: { k: string; value: GameDetails; onChange: (d: GameDetails) => void }) {
  const { x } = useX();
  const toast = useToast();
  const [busy, setBusy] = useState('');
  const [pct, setPct] = useState<number | null>(null);
  const [link, setLink] = useState('');
  const set = (p: Partial<GameDetails>) => onChange({ ...value, ...p });

  async function addImages(files: FileList | null) {
    if (!files?.length) return;
    let list = [...value.images];
    setBusy('img');
    try {
      for (const file of [...files].slice(0, MAX_IMAGES - list.length)) {
        const fd = new FormData(); fd.append('file', await shrink(file), 'image');
        const res = await fetch('/api/upload', { method: 'POST', headers: { authorization: `Bearer ${k}` }, body: fd });
        if (!res.ok) throw new Error(String(res.status));
        list = [...list, ((await res.json()) as { url: string }).url];
        onChange({ ...value, images: list });
      }
      toast.ok(x('تم رفع الصورة بنجاح'));
    } catch (e) { toast.err((e as Error).message === '500' ? x('التخزين غير مفعّل بعد (R2)') : x('فشل رفع الصورة')); }
    setBusy('');
  }

  function addVideoFile(file?: File) {
    if (!file) return;
    if (file.size > MAX_VIDEO_MB * 1024 * 1024) { toast.err(x('الفيديو أكبر من 50 ميجا. استخدم رابط يوتيوب.')); return; }
    const type = file.type === 'video/webm' ? 'video/webm' : file.type === 'video/mp4' ? 'video/mp4' : '';
    if (!type) { toast.err(x('الصيغ المدعومة: MP4 و WebM')); return; }
    setBusy('vid'); setPct(0);
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/upload');
    xhr.setRequestHeader('authorization', `Bearer ${k}`);
    xhr.setRequestHeader('content-type', type);
    xhr.upload.onprogress = (e) => { if (e.lengthComputable) setPct(Math.round((e.loaded / e.total) * 100)); };
    xhr.onerror = () => { setBusy(''); setPct(null); toast.err(x('فشل رفع الفيديو')); };
    xhr.onload = () => {
      setBusy(''); setPct(null);
      if (xhr.status >= 200 && xhr.status < 300) {
        try { const url = (JSON.parse(xhr.responseText) as { url: string }).url; onChange({ ...value, videos: [...value.videos, { title: { ar: '', en: '' }, url }] }); toast.ok(x('تم رفع الفيديو بنجاح')); } catch { toast.err(x('فشل رفع الفيديو')); }
      } else toast.err(xhr.status === 500 ? x('التخزين غير مفعّل بعد (R2)') : x('فشل رفع الفيديو'));
    };
    xhr.send(file);
  }
  function addLink() {
    const u = link.trim();
    if (!youtubeId(u)) { toast.err(x('رابط يوتيوب غير صحيح')); return; }
    set({ videos: [...value.videos, { title: { ar: '', en: '' }, url: u }] }); setLink('');
  }

  const tile = 'relative aspect-video w-[8.5rem] overflow-hidden rounded-xl border';
  const addTile = 'grid aspect-video w-[8.5rem] cursor-pointer place-items-center rounded-xl border-2 border-dashed p-2 text-center text-[.8rem] font-bold transition-colors hover:bg-[var(--glass)]';
  const xBtn = 'absolute start-1.5 top-1.5 grid h-5 w-5 place-items-center rounded-full bg-black/70 text-[.7rem] leading-none text-[#ff6b7a]';
  return (
    <div className="grid gap-3">
      <div className="mt-3 flex items-center gap-3">
        <h4 className="flex-1 font-bold">{x('لمحة عن اللعبة')}</h4>
      </div>
      {value.texts.map((t, i) => (
        <ParaCard key={i} i={i} n={value.texts.length} t={t}
          onChange={(nt) => set({ texts: value.texts.map((o, j) => (j === i ? nt : o)) })}
          onMove={(d) => set({ texts: mv(value.texts, i, d) })}
          onDel={() => set({ texts: value.texts.filter((_, j) => j !== i) })} />
      ))}
      {value.texts.length < MAX_TEXTS && <button type="button" className={`${btnG} self-start border-dashed`} style={{ borderColor: '#3b3f8f', color: '#a99bff' }} onClick={() => set({ texts: [...value.texts, { title: { ar: '', en: '' }, body: { ar: '', en: '' } }] })}>＋ {x('إضافة فقرة')}</button>}

      <h4 className="mt-3 font-bold">{x('الصور')}</h4>
      <div className="flex flex-wrap gap-3 rounded-xl border p-3" style={bd}>
        {value.images.map((src, i) => (
          <div key={src + i} className={tile} style={bd}>
            <img src={src} alt="" className="h-full w-full object-cover" />
            <button type="button" aria-label="remove" className={xBtn} onClick={() => set({ images: value.images.filter((_, j) => j !== i) })}>×</button>
            <span className="absolute bottom-1 end-1 flex gap-1 text-[.8rem]">
              <button type="button" aria-label="earlier" disabled={i === 0} className="rounded bg-black/70 px-1.5 disabled:opacity-30" onClick={() => set({ images: mv(value.images, i, -1) })}>‹</button>
              <button type="button" aria-label="later" disabled={i === value.images.length - 1} className="rounded bg-black/70 px-1.5 disabled:opacity-30" onClick={() => set({ images: mv(value.images, i, 1) })}>›</button>
            </span>
          </div>
        ))}
        {value.images.length < MAX_IMAGES && (
          <label className={addTile} style={{ borderColor: '#3b3f8f', color: '#a99bff' }}>
            <span>{busy === 'img' ? x('جارٍ الرفع…') : <>＋ {x('رفع صور')}<br /><span className="font-normal" style={{ color: 'var(--muted)' }}>{x('من الجهاز')}</span></>}</span>
            <input type="file" multiple accept="image/png,image/jpeg,image/webp,image/gif" className="sr-only" disabled={!!busy} onChange={(e) => { void addImages(e.target.files); e.target.value = ''; }} />
          </label>
        )}
      </div>

      <h4 className="mt-3 font-bold">{x('الفيديوهات')}</h4>
      <div className="grid gap-3 rounded-xl border p-3" style={bd}>
        <div className="flex flex-wrap gap-3">
          {value.videos.map((v, i) => {
            const yt = youtubeId(v.url);
            return (
              <div key={v.url + i} className="grid w-[8.5rem] gap-1.5">
                <div className={tile} style={bd}>
                  {isVideoFile(v.url) ? <video src={v.url} muted preload="metadata" className="h-full w-full object-cover" /> : yt ? <img src={`https://i.ytimg.com/vi/${yt}/mqdefault.jpg`} alt="" className="h-full w-full object-cover" /> : null}
                  <span className="pointer-events-none absolute inset-0 grid place-items-center"><i className="grid h-8 w-8 place-items-center rounded-full bg-[#3d7bff] text-[.8rem] not-italic text-white">▶</i></span>
                  <button type="button" aria-label="remove" className={xBtn} onClick={() => set({ videos: value.videos.filter((_, j) => j !== i) })}>×</button>
                </div>
                {(['ar', 'en'] as const).map((l) => (
                  <input key={l} dir={l === 'en' ? 'ltr' : 'rtl'} className={`${inp} !py-1.5 !text-[.8rem]`} style={bd} placeholder={`${x('عنوان (اختياري)')} · ${l === 'ar' ? x('عربي') : 'EN'}`} value={v.title[l]} onChange={(e) => set({ videos: value.videos.map((o, j) => (j === i ? { ...o, title: { ...o.title, [l]: e.target.value } } : o)) })} />
                ))}
              </div>
            );
          })}
          {value.videos.length < MAX_VIDEOS && (
            <label className={addTile} style={{ borderColor: '#3b3f8f', color: '#a99bff' }}>
              <span>{busy === 'vid' ? `${pct ?? 0}%` : <>＋ {x('رفع فيديو')}<br /><span className="font-normal" style={{ color: 'var(--muted)' }}>MP4 / WebM</span></>}</span>
              <input type="file" accept="video/mp4,video/webm" className="sr-only" disabled={!!busy} onChange={(e) => { addVideoFile(e.target.files?.[0]); e.target.value = ''; }} />
            </label>
          )}
        </div>
        {busy === 'vid' && <div className="h-1.5 overflow-hidden rounded-full" style={{ background: 'var(--glass-b)' }}><div className="h-full transition-[width]" style={{ width: `${pct ?? 0}%`, background: '#3d7bff' }} /></div>}
        {value.videos.length < MAX_VIDEOS && (
          <div className="flex gap-2">
            <input dir="ltr" className={inp} style={bd} placeholder="https://youtube.com/watch?v=…" value={link} onChange={(e) => setLink(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addLink(); } }} />
            <button type="button" className={`${btnG} shrink-0 whitespace-nowrap`} style={bd} onClick={addLink}>{x('إضافة رابط')}</button>
          </div>
        )}
        <p className="text-[.78rem]" style={{ color: 'var(--muted)' }}>{x('الحد الأقصى للفيديو المرفوع 50 ميجا. للفيديوهات الأطول استخدم رابط يوتيوب.')}</p>
      </div>
    </div>
  );
}

/* ---------- Games ---------- */
type GForm = { id: string; custom: boolean; hidden: boolean; name: { ar: string; en: string }; tagline: { ar: string; en: string }; genre: string; image: string; tournamentOnly: boolean; details: GameDetails };

function GamesTab({ k, onAuthFail }: { k: string; onAuthFail: () => void }) {
  const can = useCan();
  const { lang, x } = useX();
  const [rows, setRows] = useState<AdminGame[]>([]);
  const [f, setF] = useState<GForm | null>(null);
  const [q, setQ] = useState('');
  const [genre, setGenre] = useState('all');
  const [gone, setGone] = useState<string[]>([]);
  const toast = useToast();
  const load = useCallback(() => { api<GameRow[]>('/games', { key: k }).then((r) => { setRows(mergeGames(r)); setGone(r.find((i) => i.id === '__meta')?.deleted ?? []); }).catch(() => toast.err(x('تعذّر تحميل الألعاب'))); }, [k]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(load, [load]);

  const toForm = (g: AdminGame): GForm => ({ id: g.id, custom: g.custom, hidden: g.hidden, name: { ar: g.name.ar, en: g.name.en }, tagline: { ar: g.tagline.ar, en: g.tagline.en }, genre: g.genreKey, image: g.image ?? '', tournamentOnly: !!g.tournamentOnly, details: fullDetails({ ...g.details, texts: g.details?.texts?.length ? g.details.texts : g.texts }) });
  const fail = (err: unknown, m: string) => { if ((err as Error).message === '401') onAuthFail(); else toast.err((err as Error).message === '403' ? x('ليس لديك صلاحية لهذا الإجراء') : m); };
  const term = q.trim().toLowerCase();
  const shown = rows.filter((g) => (genre === 'all' || g.genreKey === genre) && (!term || `${g.name.ar} ${g.name.en} ${g.tagline.ar} ${g.tagline.en}`.toLowerCase().includes(term)));

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!f) return;
    try {
      await api(f.id ? `/games/${f.id}` : '/games', { method: f.id ? 'PUT' : 'POST', body: JSON.stringify(f), key: k });
      setF(null); toast.ok(x(f.id ? 'تم التحديث بنجاح' : 'تمت الإضافة بنجاح')); load();
    } catch (err) { fail(err, why(err, x('تحقق من اسم اللعبة'))); }
  }
  async function toggle(g: AdminGame) {
    try { await api(`/games/${g.id}`, { method: 'PUT', body: JSON.stringify({ ...toForm(g), hidden: !g.hidden }), key: k }); toast.ok(x(g.hidden ? 'تم إظهار اللعبة في الموقع' : 'تم إخفاء اللعبة من الموقع')); load(); } catch (err) { fail(err, x('تعذّر تحميل الألعاب')); }
  }
  async function del(g: AdminGame) {
    if (!window.confirm(x(g.custom ? 'حذف هذه اللعبة؟' : 'حذف هذه اللعبة من الموقع؟ يمكنك استعادتها من زر الاستعادة'))) return;
    try {
      await api(`/games/${g.id}`, { method: 'DELETE', key: k });
      if (!g.custom) await api('/games/meta', { method: 'PUT', body: JSON.stringify({ deleted: [...gone, g.id] }), key: k });
      toast.ok(x('تم الحذف بنجاح'));
    } catch (err) { fail(err, why(err, x('تعذّر تنفيذ العملية'))); }
    load();
  }
  async function restore() {
    try { await api('/games/meta', { method: 'PUT', body: JSON.stringify({ deleted: [] }), key: k }); toast.ok(x('تمت الاستعادة')); load(); } catch (err) { fail(err, why(err, x('تعذّر تنفيذ العملية'))); }
  }
  /** Moves a game one place up/down in the full list and saves the new order. */
  async function move(g: AdminGame, d: -1 | 1) {
    const i = rows.findIndex((r) => r.id === g.id), j = i + d;
    if (i < 0 || j < 0 || j >= rows.length) return;
    const next = [...rows]; [next[i], next[j]] = [next[j], next[i]];
    setRows(next);
    try { await api('/games/meta', { method: 'PUT', body: JSON.stringify({ order: next.map((r) => r.id) }), key: k }); }
    catch (err) { fail(err, why(err, x('تعذّر حفظ الترتيب'))); load(); }
  }
  const sorting = !term && genre === 'all';

  // Drag & drop reorder (mouse and touch): grab the lines handle, drop where the red line shows.
  const [drag, setDrag] = useState<{ id: string; over: number } | null>(null);
  const dragRef = useRef<{ id: string; over: number; y: number } | null>(null);
  const overAt = (y: number) => {
    const els = [...document.querySelectorAll<HTMLElement>('[data-gid]')];
    let over = els.length;
    for (let i = 0; i < els.length; i++) { const r = els[i].getBoundingClientRect(); if (y < r.top + r.height / 2) { over = i; break; } }
    return over;
  };
  const syncOver = () => { const d = dragRef.current; if (!d) return; const o = overAt(d.y); if (o !== d.over) { d.over = o; setDrag({ id: d.id, over: o }); } };
  useEffect(() => {
    if (!drag) return;
    // keep scrolling while the finger/mouse is held near the top or bottom edge
    const t = window.setInterval(() => {
      const d = dragRef.current; if (!d) return;
      const h = window.innerHeight;
      const dy = d.y < 90 ? -16 : d.y > h - 90 ? 16 : 0;
      if (dy) { let el: HTMLElement | null = document.querySelector<HTMLElement>(`[data-gid="${d.id}"]`)?.parentElement ?? null; while (el && !(el.scrollHeight > el.clientHeight + 4 && /(auto|scroll)/.test(getComputedStyle(el).overflowY))) el = el.parentElement; if (el) el.scrollBy(0, dy); else window.scrollBy(0, dy); syncOver(); }
    }, 16);
    return () => window.clearInterval(t);
  }, [!!drag]); // eslint-disable-line react-hooks/exhaustive-deps
  function dragStart(e: React.PointerEvent<HTMLButtonElement>, g: AdminGame) {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const i = rows.findIndex((r) => r.id === g.id);
    dragRef.current = { id: g.id, over: i, y: e.clientY };
    setDrag({ id: g.id, over: i });
  }
  function dragMove(e: React.PointerEvent<HTMLButtonElement>) { if (dragRef.current) { dragRef.current.y = e.clientY; syncOver(); } }
  async function dragEnd() {
    const d = dragRef.current; dragRef.current = null; setDrag(null);
    if (!d) return;
    const from = rows.findIndex((r) => r.id === d.id), to = d.over > from ? d.over - 1 : d.over;
    if (from < 0 || to === from) return;
    const next = [...rows]; const [item] = next.splice(from, 1); next.splice(to, 0, item);
    setRows(next);
    try { await api('/games/meta', { method: 'PUT', body: JSON.stringify({ order: next.map((r) => r.id) }), key: k }); }
    catch (err) { fail(err, why(err, x('تعذّر حفظ الترتيب'))); load(); }
  }
  const pairF = (name: 'name' | 'tagline', label: string, en: string, area = false) => f && (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label={lang === 'en' ? `${en} (Arabic)` : `${label} (عربي)`}>{area ? <textarea rows={2} className={inp} style={bd} value={f[name].ar} onChange={(e) => setF({ ...f, [name]: { ...f[name], ar: e.target.value } })} /> : <input className={inp} style={bd} value={f[name].ar} onChange={(e) => setF({ ...f, [name]: { ...f[name], ar: e.target.value } })} />}</Field>
      <Field label={`${en} (English)`}>{area ? <textarea dir="ltr" rows={2} className={inp} style={bd} value={f[name].en} onChange={(e) => setF({ ...f, [name]: { ...f[name], en: e.target.value } })} /> : <input dir="ltr" className={inp} style={bd} value={f[name].en} onChange={(e) => setF({ ...f, [name]: { ...f[name], en: e.target.value } })} />}</Field>
    </div>
  );

  return (
    <div>
      <PageHead refresh={load} title={`${x('الألعاب')} (${shown.length})`} sub={x('أضف وعدّل صور وأسماء الألعاب')} action={can('games', 'add') ? <button className={btnP} style={gradBtn} onClick={() => { setF({ id: '', custom: true, hidden: false, name: { ar: '', en: '' }, tagline: { ar: '', en: '' }, genre: 'Arcade', image: '', tournamentOnly: false, details: emptyDetails() }); }}>{x('+ لعبة جديدة')}</button> : undefined} />
      <div className="mb-4 flex flex-wrap gap-3">
        <div className="relative min-w-[14rem] flex-1">
          <SearchI className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 opacity-60" />
          <input className={`${inp} !ps-9`} style={bd} value={q} onChange={(e) => setQ(e.target.value)} placeholder={x('ابحث…')} />
        </div>
        <select className={`${sel} !w-auto`} style={bd} value={genre} onChange={(e) => setGenre(e.target.value)} aria-label={x('التصنيف (نوع اللعبة)')}>
          <option value="all">{x('كل الأنواع')}</option>
          {GENRE_KEYS.map((gk) => <option key={gk} value={gk}>{genreLabel(gk)[lang]}</option>)}
        </select>
      </div>
      {gone.length > 0 && <div className="mb-3 flex flex-wrap items-center gap-3 text-[.85rem]" style={{ color: 'var(--muted)' }}><span>{x('ألعاب محذوفة')}: {gone.length}</span><button type="button" className={btnG} style={bd} onClick={restore}>{x('استعادة الألعاب المحذوفة')}</button></div>}
      {!sorting && <p className="mb-3 text-[.8rem]" style={{ color: 'var(--muted)' }}>{x('لتغيير الترتيب امسح البحث واختر كل الأنواع')}</p>}
      {!shown.length && <p className="py-10 text-center" style={{ color: 'var(--muted)' }}>{x('لا توجد ألعاب مطابقة')}</p>}
      <div className="flex flex-col gap-2.5">
        {shown.map((g, gi) => (
          <Fragment key={g.id}>
            {drag && sorting && drag.over === gi && drag.over !== rows.findIndex((r) => r.id === drag.id) && drag.over !== rows.findIndex((r) => r.id === drag.id) + 1 && <div className="h-1 rounded-full" style={{ background: '#3d7bff' }} />}
          <Card data-gid={g.id} className={`flex flex-wrap items-center gap-4 p-3.5 max-sm:flex-nowrap max-sm:gap-2.5 ${g.hidden || drag?.id === g.id ? 'opacity-60' : ''} ${drag?.id === g.id ? 'scale-[.98]' : ''}`}>
            {sorting && (
              <button type="button" className="grid h-10 w-9 shrink-0 cursor-grab touch-none place-items-center rounded-lg border active:cursor-grabbing" style={bd} aria-label={x('اسحب لتغيير الترتيب')} title={x('اسحب لتغيير الترتيب')}
                onPointerDown={(e) => dragStart(e, g)} onPointerMove={dragMove} onPointerUp={dragEnd} onPointerCancel={dragEnd}
                onKeyDown={(e) => { if (e.key === 'ArrowUp') { e.preventDefault(); void move(g, -1); } else if (e.key === 'ArrowDown') { e.preventDefault(); void move(g, 1); } }}>
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden><path d="M5 7h14M5 12h14M5 17h14" /></svg>
              </button>
            )}
            <span className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl max-sm:h-12 max-sm:w-12" style={{ background: `linear-gradient(135deg, ${g.colors[0]}, ${g.colors[1]})` }}>
              {g.image && <img src={g.image} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />}
            </span>
            <div className="min-w-0 flex-1">
              <div className="truncate font-bold max-sm:whitespace-normal max-sm:break-words max-sm:leading-snug">{g.name[lang] || g.name.ar || g.name.en}</div>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-[.8rem]" style={{ color: 'var(--muted)' }}>
                <span>{genreLabel(g.genreKey)[lang]}</span>
                {g.custom && <Badge tone="blue">{x('مضافة')}</Badge>}
                {g.hidden && <Badge tone="gray">{x('مخفية')}</Badge>}
                {g.tournamentOnly && <Badge tone="amber">{x('للبطولات فقط')}</Badge>}
              </div>
            </div>
            <div className="flex shrink-0 gap-2 max-sm:gap-1.5">
              {can('games', 'edit') && (<button className={`${btnG} max-sm:!h-9 max-sm:!w-9 max-sm:!px-0`} style={bd} title={x('تعديل')} aria-label={x('تعديل')} onClick={() => { setF(toForm(g)); }}><PenI className="h-4 w-4" /></button>)}
              <button type="button" className={`${btnG} !px-3 max-sm:!h-9 max-sm:!w-9 max-sm:!px-0`} style={bd} onClick={() => toggle(g)} aria-label={g.hidden ? x('إظهار في الموقع') : x('إخفاء من الموقع')} title={g.hidden ? x('إظهار في الموقع') : x('إخفاء من الموقع')}>
                <svg viewBox="0 0 24 24" className="h-[1.15rem] w-[1.15rem]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  {g.hidden ? <><path d="M17.9 17.9A10.4 10.4 0 0 1 12 19.5C6.5 19.5 3 12 3 12a17.6 17.6 0 0 1 4.1-5.1M9.9 4.6A9.7 9.7 0 0 1 12 4.5c5.5 0 9 7.5 9 7.5a17.5 17.5 0 0 1-2.2 3.3M14.1 14.1a3 3 0 0 1-4.2-4.2" /><path d="m3 3 18 18" /></> : <><path d="M3 12s3.5-7.5 9-7.5S21 12 21 12s-3.5 7.5-9 7.5S3 12 3 12Z" /><circle cx="12" cy="12" r="3" /></>}
                </svg>
              </button>
              {can('games', 'delete') && (<button className={`${btnG} max-sm:!h-9 max-sm:!w-9 max-sm:!px-0`} style={{ ...bd, color: '#ff6b7a' }} title={x('حذف')} aria-label={x('حذف')} onClick={() => del(g)}><TrashI className="h-4 w-4" /></button>)}
            </div>
          </Card>
          </Fragment>
        ))}
        {drag && sorting && drag.over === rows.length && rows.findIndex((r) => r.id === drag.id) !== rows.length - 1 && <div className="h-1 rounded-full" style={{ background: '#3d7bff' }} />}
      </div>

      {f && (
        <Drawer title={x(f.id ? 'تعديل اللعبة' : 'لعبة جديدة')} onClose={() => setF(null)}>
          <form onSubmit={save} className="grid gap-4">
            {pairF('name', x('اسم اللعبة'), 'Name')}
            {pairF('tagline', x('الوصف القصير'), 'Short description', true)}
            <Field label={x('التصنيف (نوع اللعبة)')}>
              <select className={sel} style={bd} value={f.genre} onChange={(e) => setF({ ...f, genre: e.target.value })}>
                {GENRE_KEYS.map((gk) => <option key={gk} value={gk}>{genreLabel(gk)[lang]}</option>)}
              </select>
            </Field>
            <Field label={x('تظهر في')}>
              <select className={sel} style={bd} value={f.tournamentOnly ? '1' : '0'} onChange={(e) => setF({ ...f, tournamentOnly: e.target.value === '1' })}>
                <option value="0">{x('الموقع والبطولات')}</option>
                <option value="1">{x('البطولات فقط')}</option>
              </select>
            </Field>
            <ImageField k={k} label={x('صورة اللعبة')} value={f.image} onChange={(v) => setF({ ...f, image: v })} />
            <DetailsEditor k={k} value={f.details} onChange={(d) => setF({ ...f, details: d })} />
            {!f.custom && <p className="text-[.8rem]" style={{ color: 'var(--muted)' }}>{x('اترك أي حقل فارغاً ليرجع للافتراضي')}</p>}
            <div className="flex gap-3 pt-2"><button className={btnP} style={gradBtn} type="submit">{x('حفظ')}</button><button type="button" className={btnG} style={bd} onClick={() => setF(null)}>{x('إلغاء')}</button></div>
          </form>
        </Drawer>
      )}
    </div>
  );
}

/* ---------- Registrations ---------- */
const csvCell = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;

/** Answers to the organiser's own questions, folded under a registration. */
function QaFold({ qa }: { qa?: { q: string; a: string }[] }) {
  const { x } = useX();
  if (!qa?.length) return null;
  return (
    <details className="mt-2 text-start text-[.8rem] font-normal" dir="auto">
      <summary className="cursor-pointer font-semibold" style={{ color: 'var(--muted)' }}>{x('الإجابات')} ({qa.length})</summary>
      <dl className="m-0 mt-1 grid gap-0.5">{qa.map((p, i) => <div key={i} className="flex flex-wrap gap-x-1.5"><dt dir="auto" className="font-semibold" style={{ color: 'var(--muted)' }}>{p.q}:</dt><dd dir="auto" className="m-0 [overflow-wrap:anywhere]" style={{ whiteSpace: 'pre-wrap' }}>{p.a}</dd></div>)}</dl>
    </details>
  );
}

function RegsTab({ k, onAuthFail }: { k: string; onAuthFail: () => void }) {
  const can = useCan();
  const { x } = useX();
  const [rows, setRows] = useState<Reg[]>([]);
  const [tid, setTid] = useState('all');
  const [q, setQ] = useState('');
  const toast = useToast();
  const load = useCallback(() => { api<Reg[]>('/registrations', { key: k }).then(setRows).catch((e: Error) => { if (e.message === '401') onAuthFail(); else toast.err(x('تعذّر تحميل التسجيلات')); }); }, [k, onAuthFail]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(load, [load]);

  const tournaments = useMemo(() => [...new Map(rows.map((r) => [r.tournament_id, r.tournament_name])).entries()], [rows]);
  const shown = rows.filter((r) => (tid === 'all' || r.tournament_id === tid) && (!q.trim() || `${r.plato_id} ${r.team_name} ${r.members} ${(r.qa ?? []).map((p) => `${p.q} ${p.a}`).join(' ')}`.toLowerCase().includes(q.trim().toLowerCase())));

  function exportCsv() {
    const head = ['البطولة', 'النوع', 'Plato ID', 'اسم الفريق', 'الأعضاء', 'اللغة', 'التاريخ', 'الإجابات'];
    const lines = [head, ...shown.map((r) => [r.tournament_name, r.mode === 'team' ? 'فريق' : 'فردي', r.plato_id, r.team_name, r.members, r.lang, r.created_at, (r.qa ?? []).map((p) => `${p.q}: ${p.a}`).join(' | ')])];
    const blob = new Blob(['﻿' + lines.map((l) => l.map(csvCell).join(',')).join('\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'elite-registrations.csv'; a.click();
    URL.revokeObjectURL(a.href);
  }
  async function del(id: number) {
    if (!window.confirm(x('حذف هذا التسجيل؟'))) return;
    await api(`/registrations/${id}`, { method: 'DELETE', key: k }).then(() => toast.ok(x('تم الحذف بنجاح'))).catch(() => toast.err(x('تعذّر تنفيذ العملية')));
    load();
  }

  return (
    <div>
      <PageHead refresh={load} title={`${x('التسجيلات')} (${shown.length})`} sub={x('من سجّل في كل بطولة')} action={<button className={btnP} style={gradBtn} onClick={exportCsv} disabled={!shown.length}>{x('تصدير CSV')}</button>} />
      <div className="mb-4 flex flex-wrap gap-3">
        <div className="relative min-w-[14rem] flex-1">
          <SearchI className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 opacity-60" />
          <input className={`${inp} !ps-9`} style={bd} value={q} onChange={(e) => setQ(e.target.value)} placeholder={x('ابحث…')} />
        </div>
        <select className={`${sel} !w-auto`} style={bd} value={tid} onChange={(e) => setTid(e.target.value)}>
          <option value="all">{x('كل البطولات')}</option>
          {tournaments.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
        </select>
      </div>
      {/* phones: one card per registration, no sideways scrolling */}
      <div className="grid gap-3 md:hidden">
        {shown.map((r) => (
          <Card key={r.id} className="p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="font-bold [overflow-wrap:anywhere]">{r.tournament_name}</div>
                <div className="mt-1 text-[.95rem] font-semibold" dir="ltr" style={{ textAlign: 'start' }}>{r.plato_id}</div>
              </div>
              {can('regs', 'delete') && <button className="shrink-0 p-1" style={{ color: '#ff6b7a' }} title={x('حذف')} aria-label={x('حذف')} onClick={() => del(r.id)}><TrashI className="h-[18px] w-[18px]" /></button>}
            </div>
            {r.team_name && <div className="mt-2 text-[.88rem]"><span style={{ color: 'var(--muted)' }}>{x('الفريق')}: </span>{r.team_name}</div>}
            {r.members && <div className="mt-1 whitespace-pre-line text-[.85rem] [overflow-wrap:anywhere]" dir="ltr" style={{ textAlign: 'start' }}>{r.members}</div>}
            <QaFold qa={r.qa} />
            <div className="mt-2 text-[.78rem]" dir="ltr" style={{ textAlign: 'start', color: 'var(--muted)' }}>{r.created_at}</div>
          </Card>
        ))}
        {!shown.length && <Card className="p-8 text-center" ><span style={{ color: 'var(--muted)' }}>{x('لا توجد تسجيلات بعد.')}</span></Card>}
      </div>
      <Card className="hidden overflow-x-auto md:block">
        <table className="w-full min-w-[42rem] text-[.88rem]">
          <thead><tr style={{ color: 'var(--muted)' }}>{[x('البطولة'), 'Plato ID', x('الفريق'), x('الأعضاء'), x('التاريخ'), ''].map((h, i) => <th key={i} className="px-4 py-3 text-center text-[.78rem] font-bold uppercase tracking-wide">{h}</th>)}</tr></thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r.id} className="border-t align-top" style={{ borderColor: 'var(--glass-b)' }}>
                <td className="px-4 py-3 text-center">{r.tournament_name}</td>
                <td className="px-4 py-3 font-semibold" dir="ltr" style={{ textAlign: 'center' }}>{r.plato_id}<QaFold qa={r.qa} /></td>
                <td className="px-4 py-3 text-center">{r.team_name || '—'}</td>
                <td className="whitespace-pre-line px-4 py-3 text-center" dir="ltr" style={{ textAlign: 'center' }}>{r.members || '—'}</td>
                <td className="px-4 py-3" dir="ltr" style={{ textAlign: 'center', color: 'var(--muted)' }}>{r.created_at}</td>
                <td className="px-4 py-3">{can('regs', 'delete') && <button className="p-1" style={{ color: '#ff6b7a' }} title={x('حذف')} aria-label={x('حذف')} onClick={() => del(r.id)}><TrashI className="h-[18px] w-[18px]" /></button>}</td>
              </tr>
            ))}
            {!shown.length && <tr><td colSpan={6} className="p-8 text-center" style={{ color: 'var(--muted)' }}>{x('لا توجد تسجيلات بعد.')}</td></tr>}
          </tbody>
        </table>
      </Card>
    </div>
  );
}

/* ---------- Login ---------- */
function PwInput({ value, onChange, label, auto, focus }: { value: string; onChange: (v: string) => void; label: string; auto: string; focus?: boolean }) {
  const { x } = useX();
  const [show, setShow] = useState(false);
  return (
    <label className="mt-4 flex flex-col gap-2 text-[.85rem] font-semibold" style={{ color: 'var(--muted)' }}>{label}
      <span className="relative block">
        <LockI className="pointer-events-none absolute start-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 opacity-60" />
        <input type={show ? 'text' : 'password'} autoFocus={focus} autoComplete={auto} dir="ltr" className={`${inp} !py-3 !ps-10 !pe-11`} style={{ ...bd, textAlign: 'start' }} value={value} onChange={(e) => onChange(e.target.value)} />
        <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? x('إخفاء') : x('إظهار')} className="absolute end-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg opacity-70 hover:opacity-100">
          {show ? <EyeOffI className="h-[18px] w-[18px]" /> : <EyeI className="h-[18px] w-[18px]" />}
        </button>
      </span>
    </label>
  );
}

function AuthShell({ children, onSubmit, title, sub }: { children: ReactNode; onSubmit: (e: FormEvent) => void; title: string; sub: string }) {
  const { x } = useX();
  return (
    <section className="admin-bg relative grid min-h-[100svh] place-items-center overflow-hidden px-5 py-10">
      <div className="absolute end-4 top-4 z-10 flex gap-2"><AdThemeBtn /><LanguageSwitcher /></div>
      <div aria-hidden="true" className="pointer-events-none absolute -top-40 start-1/2 h-[28rem] w-[28rem] -translate-x-1/2 rounded-full opacity-40 blur-3xl" style={{ background: 'radial-gradient(circle,#3d7bff,transparent 70%)' }} />
      <form onSubmit={onSubmit} className="relative w-full max-w-[26rem] rounded-[1.75rem] border p-8 shadow-2xl" style={{ background: 'var(--glass)', borderColor: 'var(--glass-b)', backdropFilter: 'blur(22px)', WebkitBackdropFilter: 'blur(22px)' }}>
        <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl text-white" style={gradBtn}>
          <span aria-hidden="true" className="inline-block h-9 w-9 bg-current" style={ninja} />
        </div>
        <h1 className="mt-5 text-center text-[1.55rem] font-extrabold">{title}</h1>
        <p className="mt-1 text-center text-[.92rem]" style={{ color: 'var(--muted)' }}>{sub}</p>
        {children}
        <a href="/" className="mt-5 flex items-center justify-center gap-2 text-[.85rem]" style={{ color: 'var(--muted)' }}><ArrowIcon className="h-4 w-4 -scale-x-100 rtl:scale-x-100" />{x('العودة للموقع')}</a>
      </form>
    </section>
  );
}
const ErrBox = ({ text }: { text: string }) => (text ? <p role="alert" className="mt-3 rounded-lg px-3 py-2 text-[.88rem] font-semibold" style={{ color: '#ff6b7a', background: 'rgba(255,77,94,.12)' }}>{text}</p> : null);

function Login({ onDone }: { onDone: (key: string, me: Me) => void }) {
  const { x } = useX();
  const [user, setUser] = useState('');
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy || !pw || !user.trim()) return;
    setBusy(true); setErr('');
    try {
      const res = await fetch('/api/admin/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: user.trim(), password: pw }) });
      const j = (await res.json().catch(() => ({}))) as { token?: string; username?: string; role?: 'owner' | 'admin'; perms?: Perms; mustChange?: boolean; recovery?: boolean; error?: string; left?: number };
      if (res.ok && j.token) { onDone(j.token, { username: j.username ?? user, role: j.role ?? 'admin', perms: j.perms ?? {}, mustChange: !!j.mustChange, recovery: !!j.recovery }); setBusy(false); return; }
      if (j.error === 'locked') setErr(x('الحساب مقفل. تواصل مع المشرف الرئيسي لفتحه'));
      else if (j.error === 'disabled') setErr(x('الحساب موقوف. تواصل مع المشرف الرئيسي'));
      else if (j.error === 'expired') setErr(x('انتهت صلاحية كلمة المرور المؤقتة. اطلب من المشرف الرئيسي كلمة جديدة'));
      else if (res.status === 401) setErr(j.left ? `${x('اسم المستخدم أو كلمة المرور غير صحيحة')} (${x('محاولات متبقية')}: ${j.left})` : x('اسم المستخدم أو كلمة المرور غير صحيحة'));
      else setErr(x('تعذّر الاتصال بالخادم'));
    } catch { setErr(x('تعذّر الاتصال بالخادم')); }
    setBusy(false);
  }

  return (
    <AuthShell onSubmit={submit} title={x('مرحبًا بك')} sub={`Plato AR · ${x('لوحة التحكم')}`}>
      <label className="mt-7 flex flex-col gap-2 text-[.85rem] font-semibold" style={{ color: 'var(--muted)' }}>{x('اسم المستخدم')}
        <input autoFocus autoComplete="username" autoCapitalize="none" spellCheck={false} dir="ltr" className={`${inp} !py-3`} style={{ ...bd, textAlign: 'start' }} value={user} onChange={(e) => setUser(e.target.value)} />
      </label>
      <PwInput value={pw} onChange={setPw} label={x('كلمة المرور')} auto="current-password" />
      <ErrBox text={err} />
      <button type="submit" disabled={busy || !pw || !user.trim()} className={`${btnP} mt-6 w-full !py-3 text-[1rem]`} style={gradBtn}>{busy ? x('جارٍ الدخول…') : x('دخول')}</button>
    </AuthShell>
  );
}

/** Change-password form. Forced at the first login (temporary password) and also used voluntarily from the sidebar. */
function usePwForm(k: string, me: Me, onOk: () => void) {
  const { x } = useX();
  const [cur, setCur] = useState(''); const [n1, setN1] = useState(''); const [n2, setN2] = useState('');
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const needCur = !me.recovery;
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (n1.length < 10) { setErr(x('يجب أن تتكون كلمة المرور من 10 أحرف على الأقل')); return; }
    if (n1 !== n2) { setErr(x('كلمتا المرور غير متطابقتين')); return; }
    setBusy(true); setErr('');
    try { await api('/admin/password', { method: 'POST', key: k, body: JSON.stringify({ current: cur, next: n1 }) }); onOk(); }
    catch (ex) {
      const m = (ex as Error).message;
      setErr(m === '401' ? x('كلمة المرور الحالية غير صحيحة') : m === '400' ? x('اختر كلمة مختلفة عن الحالية وعن اسم المستخدم') : x('تعذّر الاتصال بالخادم'));
    }
    setBusy(false);
  }
  const fields = (
    <>
      {needCur && <PwInput value={cur} onChange={setCur} label={x('كلمة المرور الحالية')} auto="current-password" focus />}
      <PwInput value={n1} onChange={setN1} label={x('كلمة المرور الجديدة (10 أحرف على الأقل)')} auto="new-password" focus={!needCur} />
      <PwInput value={n2} onChange={setN2} label={x('أعد كتابة كلمة المرور الجديدة')} auto="new-password" />
      <ErrBox text={err} />
    </>
  );
  return { submit, fields, busy, ready: !!n1 && !!n2 && (!needCur || !!cur) };
}

function ForceChange({ k, me, onDone, onLogout }: { k: string; me: Me; onDone: () => void; onLogout: () => void }) {
  const { x } = useX();
  const f = usePwForm(k, me, onDone);
  return (
    <AuthShell onSubmit={f.submit} title={x('اختر كلمة مرور جديدة')} sub={`${x('الحساب')}: ${me.username}`}>
      <p className="mt-4 text-center text-[.88rem]" style={{ color: 'var(--muted)' }}>{x('كلمة المرور الحالية مؤقتة. يجب تغييرها قبل المتابعة')}</p>
      {f.fields}
      <button type="submit" disabled={f.busy || !f.ready} className={`${btnP} mt-6 w-full !py-3 text-[1rem]`} style={gradBtn}>{f.busy ? x('جارٍ الحفظ…') : x('حفظ ومتابعة')}</button>
      <button type="button" onClick={onLogout} className="mt-3 w-full text-center text-[.85rem]" style={{ color: 'var(--muted)' }}>{x('تسجيل خروج')}</button>
    </AuthShell>
  );
}

/** Each admin adds their own email: it is where "a tournament is waiting for review" reaches them. */
function EmailDrawer({ k, onClose }: { k: string; onClose: () => void }) {
  const { x } = useX();
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => { api<{ email?: string }>('/admin/me', { key: k }).then((r) => { setEmail(r.email ?? ''); setReady(true); }).catch(() => setReady(true)); }, [k]);
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true); setErr('');
    try { await api('/admin/me', { method: 'PUT', key: k, body: JSON.stringify({ email: email.trim() }) }); toast.ok(x('تم حفظ البريد الإلكتروني')); onClose(); }
    catch (ex) { const m = (ex as Error).message; setErr(m === '400' ? x('البريد الإلكتروني غير صحيح') : x('تعذّر الحفظ (تأكد من إضافة عمود البريد الإلكتروني في قاعدة البيانات)')); }
    setBusy(false);
  }
  return (
    <Drawer title={x('البريد الإلكتروني للإشعارات')} onClose={onClose}>
      <form onSubmit={submit}>
        <p className="mb-3 text-[.88rem]" style={{ color: 'var(--muted)' }}>{x('يصلك على هذا البريد تنبيه عند إرسال بطولة جديدة للمراجعة. اختياري: اتركه فارغاً وسترى الإشعارات داخل لوحة الإدارة فقط (الجرس).')}</p>
        <Field label={x('البريد الإلكتروني')}><input type="email" dir="ltr" className={inp} style={{ borderColor: 'var(--glass-b)' }} value={email} maxLength={120} placeholder="name@example.com" autoComplete="email" disabled={!ready} onChange={(e) => setEmail(e.target.value)} /></Field>
        <ErrBox text={err} />
        <button type="submit" disabled={busy || !ready} className={`${btnP} mt-6 w-full`} style={gradBtn}>{busy ? x('جارٍ الحفظ…') : x('حفظ')}</button>
      </form>
    </Drawer>
  );
}

function PwDrawer({ k, me, onClose }: { k: string; me: Me; onClose: () => void }) {
  const { x } = useX();
  const toast = useToast();
  const f = usePwForm(k, me, () => { toast.ok(x('تم تغيير كلمة المرور')); onClose(); });
  return (
    <Drawer title={x('تغيير كلمة المرور')} onClose={onClose}>
      <form onSubmit={f.submit}>
        {f.fields}
        <button type="submit" disabled={f.busy || !f.ready} className={`${btnP} mt-6 w-full`} style={gradBtn}>{f.busy ? x('جارٍ الحفظ…') : x('حفظ')}</button>
      </form>
    </Drawer>
  );
}

/* ---------- Admin accounts (owner only) ---------- */
type AdminRow = { username: string; role: 'owner' | 'admin'; perms: Perms; mustChange: boolean; tempExpires: number; disabled: boolean; locked: boolean; lastLogin: number; createdAt: number; createdBy: string };
const PERM_ROWS: { sec: keyof Perms; label: string; acts: [string, string][] }[] = [
  { sec: 'news', label: 'الأخبار', acts: [['add', 'إضافة'], ['edit', 'تعديل'], ['delete', 'حذف']] },
  { sec: 'tournaments', label: 'البطولات', acts: [['add', 'إضافة'], ['edit', 'تعديل'], ['delete', 'حذف']] },
  { sec: 'games', label: 'الألعاب', acts: [['add', 'إضافة'], ['edit', 'تعديل'], ['delete', 'حذف']] },
  { sec: 'regs', label: 'التسجيلات', acts: [['view', 'عرض'], ['delete', 'حذف']] },
];
const PRESET_LIST: { id: string; label: string; perms: Perms }[] = [
  { id: 'news', label: 'محرر أخبار', perms: { news: ['add', 'edit', 'delete'] } },
  { id: 'tournaments', label: 'منظم بطولات', perms: { tournaments: ['add', 'edit', 'delete'], regs: ['view'] } },
  { id: 'games', label: 'مدير ألعاب', perms: { games: ['add', 'edit', 'delete'] } },
  { id: 'full', label: 'كامل', perms: { news: ['add', 'edit', 'delete'], tournaments: ['add', 'edit', 'delete'], games: ['add', 'edit', 'delete'], regs: ['view', 'delete'] } },
];
const sameP = (a: Perms, b: Perms) => PERM_ROWS.every((r) => [...(a[r.sec] ?? [])].sort().join() === [...(b[r.sec] ?? [])].sort().join());

function PermGrid({ value, onChange }: { value: Perms; onChange: (p: Perms) => void }) {
  const { x } = useX();
  const flip = (sec: keyof Perms, act: string) => {
    let cur = [...(value[sec] ?? [])];
    if (cur.includes(act)) { cur = cur.filter((a) => a !== act); if (sec === 'regs' && act === 'view') cur = []; }
    else { cur.push(act); if (sec === 'regs' && act === 'delete' && !cur.includes('view')) cur.push('view'); }
    const n = { ...value, [sec]: cur }; if (!cur.length) delete n[sec];
    onChange(n);
  };
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        {PRESET_LIST.map((pr) => {
          const on = sameP(value, pr.perms);
          return <button key={pr.id} type="button" onClick={() => onChange(pr.perms)} className="rounded-full border px-3 py-1.5 text-[.82rem] font-bold transition" style={on ? { color: '#fff', ...gradBtn, borderColor: 'transparent' } : bd}>{x(pr.label)}</button>;
        })}
      </div>
      <div className="mt-1 flex flex-col gap-1.5">
        {PERM_ROWS.map((r) => (
          <div key={r.sec} className="flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-xl border px-3.5 py-2.5" style={{ borderColor: 'var(--glass-b)' }}>
            <span className="min-w-[5.5rem] text-[.9rem] font-extrabold">{x(r.label)}</span>
            {r.acts.map(([a, l]) => (
              <label key={a} className="inline-flex cursor-pointer items-center gap-1.5 text-[.88rem] font-semibold">
                <input type="checkbox" className="h-4 w-4 accent-[#3d7bff]" checked={!!value[r.sec]?.includes(a)} onChange={() => flip(r.sec, a)} />{x(l)}
              </label>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

const permText = (p: Perms, x: (s: string) => string) => {
  const t = PERM_ROWS.filter((r) => p[r.sec]?.length).map((r) => `${x(r.label)}: ${(p[r.sec] ?? []).map((a) => x(r.acts.find((z) => z[0] === a)?.[1] ?? a)).join(' · ')}`);
  return t.length ? t : [x('بدون صلاحيات')];
};

function TempPw({ r, onClose }: { r: { username: string; password: string }; onClose: () => void }) {
  const { x } = useX();
  const [copied, setCopied] = useState(false);
  const txt = `${x('اسم المستخدم')}: ${r.username}\n${x('كلمة المرور المؤقتة')}: ${r.password}`;
  return (
    <Drawer title={x('كلمة المرور المؤقتة')} onClose={onClose}>
      <p className="text-[.92rem]" style={{ color: 'var(--muted)' }}>{x('سلّمها للمشرف بنفسك. تظهر مرة واحدة فقط، وصلاحيتها 7 أيام، وسيُطلب منه تغييرها عند أول دخول')}</p>
      <div dir="ltr" className="mt-4 rounded-xl border p-4 text-center" style={{ borderColor: 'var(--glass-b)', background: 'var(--chip-bg)' }}>
        <div className="text-[.82rem]" style={{ color: 'var(--muted)' }}>{r.username}</div>
        <div className="mt-1 select-all text-[1.5rem] font-black tracking-wider">{r.password}</div>
      </div>
      <div className="mt-5 flex gap-2">
        <button type="button" className={`${btnP} flex-1`} style={gradBtn} onClick={() => { void navigator.clipboard?.writeText(txt).then(() => setCopied(true)).catch(() => undefined); }}>{copied ? x('تم النسخ') : x('نسخ')}</button>
        <button type="button" className={btnG} style={bd} onClick={onClose}>{x('تم')}</button>
      </div>
    </Drawer>
  );
}

type LogRow = { id: number; at: number; username: string; action: string; target: string; detail: string };
const LOG_ACTION: Record<string, string> = {
  'login.ok': 'تسجيل دخول', 'login.recovery': 'دخول بمفتاح الاسترجاع', 'login.fail': 'محاولة دخول فاشلة', 'login.blocked': 'محاولة على حساب مقفل', 'login.lockout': 'قفل الحساب بعد محاولات فاشلة',
  'password.change': 'تغيير كلمة المرور',
  'admins.create': 'إنشاء حساب مشرف', 'admins.permissions': 'تعديل صلاحيات', 'admins.disable': 'إيقاف حساب', 'admins.enable': 'تفعيل حساب', 'admins.unlock': 'فتح حساب مقفل', 'admins.reset': 'كلمة مرور مؤقتة جديدة',
  'news.add': 'إضافة خبر', 'news.edit': 'تعديل خبر', 'news.delete': 'حذف خبر',
  'tournaments.add': 'إضافة بطولة', 'tournaments.edit': 'تعديل بطولة', 'tournaments.delete': 'حذف بطولة', 'tournaments.bracket': 'تعديل شجرة/بث',
  'games.add': 'إضافة لعبة', 'games.edit': 'تعديل لعبة', 'games.delete': 'حذف لعبة', 'games.order': 'ترتيب/حذف ألعاب',
  'regs.delete': 'حذف تسجيل', 'members.view': 'عرض قائمة الأعضاء', 'tournaments.editor.add': 'إضافة محرر لبطولة', 'tournaments.editor.perms': 'تعديل صلاحيات محرر بطولة', 'tournaments.editor.remove': 'إزالة محرر من بطولة',
};
Object.assign(EN, {"سجل النشاط": "Activity log", "سجل دائم لا يمكن تعديله أو حذفه. يعرض من فعل ماذا ومتى": "A permanent log that cannot be edited or deleted. Shows who did what and when", "كل الإداريين": "All admins", "كل الأحداث": "All events", "من": "From", "إلى": "To", "تحميل المزيد": "Load more", "لا توجد سجلات": "No entries", "جدول السجل غير موجود في قاعدة البيانات. شغّل أمر الإنشاء من ADMIN-SETUP.md": "The log table is missing from the database. Run the create statement from ADMIN-SETUP.md", "تعذّر تحميل السجل": "Could not load the log", "المشرف": "Admin", "الوقت": "Time", "الحدث": "Event", "الهدف": "Target", "التفاصيل": "Details", "تسجيل دخول": "Sign-in", "دخول بمفتاح الاسترجاع": "Recovery-key sign-in", "محاولة دخول فاشلة": "Failed sign-in", "محاولة على حساب مقفل": "Attempt on a locked account", "قفل الحساب بعد محاولات فاشلة": "Account locked after failed attempts", "تغيير كلمة المرور": "Password changed", "إنشاء حساب مشرف": "Admin account created", "تعديل صلاحيات": "Permissions changed", "إيقاف حساب": "Account disabled", "تفعيل حساب": "Account enabled", "فتح حساب مقفل": "Account unlocked", "كلمة مرور مؤقتة جديدة": "New temporary password", "إضافة خبر": "News added", "تعديل خبر": "News edited", "حذف خبر": "News deleted", "إضافة بطولة": "Tournament added", "تعديل بطولة": "Tournament edited", "حذف بطولة": "Tournament deleted", "تعديل شجرة/بث": "Bracket/stream edited", "إضافة لعبة": "Game added", "تعديل لعبة": "Game edited", "حذف لعبة": "Game deleted", "ترتيب/حذف ألعاب": "Games order/removal", "حذف تسجيل": "Registration deleted"});

/** Owner-only, read-only activity log. There is deliberately no edit or delete control anywhere. */
function LogTab({ k, onAuthFail }: { k: string; onAuthFail: () => void }) {
  const { x, lang } = useX();
  const toast = useToast();
  const [rows, setRows] = useState<LogRow[]>([]);
  const [users, setUsers] = useState<string[]>([]);
  const [actions, setActions] = useState<string[]>([]);
  const [more, setMore] = useState(false);
  const [missing, setMissing] = useState(false);
  const [f, setF] = useState({ user: '', action: '', from: '', to: '' });
  const qs = useCallback((before?: number) => {
    const q = new URLSearchParams();
    if (f.user) q.set('user', f.user);
    if (f.action) q.set('action', f.action);
    if (f.from) q.set('from', String(new Date(`${f.from}T00:00:00`).getTime()));
    if (f.to) q.set('to', String(new Date(`${f.to}T00:00:00`).getTime() + 86400000));
    if (before) q.set('before', String(before));
    return q.toString();
  }, [f]);
  const load = useCallback((append = false) => {
    const before = append && rows.length ? rows[rows.length - 1].id : undefined;
    api<{ rows: LogRow[]; users: string[]; actions: string[]; more: boolean; missing?: boolean }>(`/admin/log?${qs(before)}`, { key: k })
      .then((r) => { setRows((p) => (append ? [...p, ...r.rows] : r.rows)); setUsers(r.users); setActions(r.actions); setMore(r.more); setMissing(!!r.missing); })
      .catch((e: Error) => { if (e.message === '401') onAuthFail(); else toast.err(x('تعذّر تحميل السجل')); });
  }, [k, qs, rows]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { load(false); }, [f, k]); // eslint-disable-line react-hooks/exhaustive-deps
  const when = (t: number) => new Date(t).toLocaleString(lang === 'en' ? 'en-GB' : 'ar-SA-u-ca-gregory', { dateStyle: 'medium', timeStyle: 'medium' });
  const sel = 'h-10 rounded-xl border border-white/15 bg-white/[.06] px-3 text-[.9rem] text-inherit';
  const fmt = (d: string) => {
    if (!d) return null;
    try {
      const o = JSON.parse(d) as Record<string, unknown>;
      return Object.entries(o).filter(([, v]) => v !== undefined).map(([key, v]) => (Array.isArray(v) && v.length === 2 && typeof v[0] === 'string'
        ? <div key={key} dir="ltr" className="text-left"><b>{key}</b>: <span className="opacity-60 line-through">{String(v[0]) || '∅'}</span> → <span>{String(v[1]) || '∅'}</span></div>
        : <div key={key} dir="ltr" className="text-left"><b>{key}</b>: {typeof v === 'object' ? JSON.stringify(v) : String(v)}</div>));
    } catch { return d; }
  };
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-[.95rem] opacity-70">{x('سجل دائم لا يمكن تعديله أو حذفه. يعرض من فعل ماذا ومتى')}</p><RefreshBtn onClick={() => load(false)} /></div>
      <div className="flex flex-wrap gap-2">
        <select className={sel} value={f.user} onChange={(e) => setF({ ...f, user: e.target.value })} aria-label={x('المشرف')}>
          <option value="">{x('كل الإداريين')}</option>{users.map((u) => <option key={u} value={u}>{u}</option>)}
        </select>
        <select className={sel} value={f.action} onChange={(e) => setF({ ...f, action: e.target.value })} aria-label={x('الحدث')}>
          <option value="">{x('كل الأحداث')}</option>{actions.map((a) => <option key={a} value={a}>{LOG_ACTION[a] ? x(LOG_ACTION[a]) : a}</option>)}
        </select>
        <label className="flex items-center gap-2 text-[.85rem] opacity-80">{x('من')}<input type="date" className={sel} value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} /></label>
        <label className="flex items-center gap-2 text-[.85rem] opacity-80">{x('إلى')}<input type="date" className={sel} value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} /></label>
      </div>
      {missing && <p className="rounded-xl border border-[#ffc93c]/40 bg-[#ffc93c]/10 p-3 text-[.9rem]">{x('جدول السجل غير موجود في قاعدة البيانات. شغّل أمر الإنشاء من ADMIN-SETUP.md')}</p>}
      <div className="overflow-x-auto rounded-2xl border border-white/10">
        <table className="w-full min-w-[40rem] text-start text-[.88rem]">
          <thead className="bg-white/[.06] text-[.8rem] opacity-80"><tr>{['الوقت', 'المشرف', 'الحدث', 'الهدف', 'التفاصيل'].map((h) => <th key={h} className="px-3 py-2 text-start font-bold">{x(h)}</th>)}</tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-t border-white/10 align-top">
                <td className="whitespace-nowrap px-3 py-2 opacity-80">{when(r.at)}</td>
                <td className="px-3 py-2 font-bold" dir="ltr">{r.username}</td>
                <td className="px-3 py-2">{LOG_ACTION[r.action] ? x(LOG_ACTION[r.action]) : r.action}</td>
                <td className="px-3 py-2" dir="auto">{r.target}</td>
                <td className="px-3 py-2 text-[.8rem] opacity-90">{fmt(r.detail)}</td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={5} className="px-3 py-8 text-center opacity-60">{x('لا توجد سجلات')}</td></tr>}
          </tbody>
        </table>
      </div>
      {more && <button type="button" onClick={() => load(true)} className="h-10 rounded-xl border border-white/20 px-4 font-bold">{x('تحميل المزيد')}</button>}
    </div>
  );
}

type MemberRow = { id: string; handle: string; name: string; provider: string; createdAt: string; brackets: number };
const PROVIDER_NAME: Record<string, string> = { discord: 'Discord', google: 'Google', email: 'الإيميل' };
Object.assign(EN, { 'الأعضاء': 'Members', 'الحسابات التي أنشأها الزوار في الموقع. للعرض فقط، ولا يظهر الإيميل': 'Accounts visitors made on the site. View only; emails are not shown', 'ابحث باليوزر أو الاسم': 'Search by username or name', 'اليوزر': 'Username', 'الاسم': 'Name', 'طريقة الدخول': 'Sign-in', 'تاريخ التسجيل': 'Joined', 'بطولاته': 'Brackets', 'لا يوجد أعضاء': 'No members', 'تعذّر تحميل الأعضاء': 'Could not load the members', 'الإيميل': 'Email', 'إجمالي الأعضاء': 'Total members', 'تعذّر قراءة جدول الأعضاء': 'Could not read the members table', 'عرض قائمة الأعضاء': 'Viewed the members list' });

/** Owner-only, read-only list of the members who made an account on the site: username, name, how they sign in, when they joined and how many brackets they made. No email is shown (the server never sends it) and there is no edit or delete control. */
function MembersTab({ k, onAuthFail }: { k: string; onAuthFail: () => void }) {
  const { x, lang } = useX();
  const toast = useToast();
  const [rows, setRows] = useState<MemberRow[]>([]);
  const [total, setTotal] = useState(0);
  const [more, setMore] = useState(false);
  const [missing, setMissing] = useState(false);
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const seq = useRef(0);
  const load = useCallback((append: boolean, text: string, offset: number) => {
    const mine = ++seq.current; // an older answer (typing fast) never replaces a newer one
    setBusy(true);
    api<{ total: number; more: boolean; rows: MemberRow[]; missing?: boolean }>(`/admin/members?q=${encodeURIComponent(text)}&offset=${offset}`, { key: k })
      .then((r) => { if (mine !== seq.current) return; setRows((p) => (append ? [...p, ...r.rows] : r.rows)); setTotal(r.total); setMore(r.more); setMissing(!!r.missing); })
      .catch((e: Error) => { if (mine !== seq.current) return; if (e.message === '401') onAuthFail(); else toast.err(x('تعذّر تحميل الأعضاء')); })
      .finally(() => { if (mine === seq.current) setBusy(false); });
  }, [k]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const h = window.setTimeout(() => load(false, q.trim(), 0), q ? 350 : 0); return () => window.clearTimeout(h); }, [q, load]);
  const when = (iso: string) => { const t = Date.parse(iso); return Number.isNaN(t) ? '—' : new Date(t).toLocaleDateString(lang === 'en' ? 'en-GB' : 'ar-SA-u-ca-gregory-nu-latn', { dateStyle: 'medium' }); };
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[.95rem] opacity-70">{x('الحسابات التي أنشأها الزوار في الموقع. للعرض فقط، ولا يظهر الإيميل')}</p>
        <RefreshBtn onClick={() => load(false, q.trim(), 0)} />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <input className={`${inp} max-w-[22rem]`} style={bd} dir="auto" value={q} maxLength={40} placeholder={x('ابحث باليوزر أو الاسم')} aria-label={x('ابحث باليوزر أو الاسم')} onChange={(e) => setQ(e.target.value)} />
        <span className="text-[.9rem] font-bold opacity-80">{x('إجمالي الأعضاء')}: {total}</span>
      </div>
      {missing && <p className="rounded-xl border border-[#ffc93c]/40 bg-[#ffc93c]/10 p-3 text-[.9rem]">{x('تعذّر قراءة جدول الأعضاء')}</p>}
      <div className="overflow-x-auto rounded-2xl border border-white/10">
        <table className="w-full min-w-[34rem] text-start text-[.88rem]">
          <thead className="bg-white/[.06] text-[.8rem] opacity-80"><tr>{['اليوزر', 'الاسم', 'طريقة الدخول', 'تاريخ التسجيل', 'بطولاته'].map((h) => <th key={h} className="px-3 py-2 text-start font-bold">{x(h)}</th>)}</tr></thead>
          <tbody>
            {rows.map((m) => (
              <tr key={m.id} className="border-t border-white/10 align-middle">
                <td className="px-3 py-2"><b dir="ltr">{m.handle ? `@${m.handle}` : '—'}</b></td>
                <td className="px-3 py-2"><span dir="auto" className="inline-block">{m.name || '—'}</span></td>
                <td className="px-3 py-2">{PROVIDER_NAME[m.provider] ? x(PROVIDER_NAME[m.provider]) : m.provider}</td>
                <td className="whitespace-nowrap px-3 py-2 opacity-80">{when(m.createdAt)}</td>
                <td className="px-3 py-2">{m.brackets}</td>
              </tr>
            ))}
            {!rows.length && !busy && <tr><td colSpan={5} className="px-3 py-8 text-center opacity-60">{x('لا يوجد أعضاء')}</td></tr>}
          </tbody>
        </table>
      </div>
      {more && <button type="button" disabled={busy} onClick={() => load(true, q.trim(), rows.length)} className="h-10 rounded-xl border border-white/20 px-4 font-bold">{x('تحميل المزيد')}</button>}
    </div>
  );
}

function AdminsTab({ k, onAuthFail, meName }: { k: string; onAuthFail: () => void; meName: string }) {
  const { x, lang } = useX();
  const toast = useToast();
  const [rows, setRows] = useState<AdminRow[]>([]);
  const [add, setAdd] = useState<{ username: string; perms: Perms } | null>(null);
  const [edit, setEdit] = useState<{ username: string; perms: Perms } | null>(null);
  const [temp, setTemp] = useState<{ username: string; password: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => { api<AdminRow[]>('/admin/admins', { key: k }).then(setRows).catch((e: Error) => { if (e.message === '401') onAuthFail(); else toast.err(x('تعذّر تحميل الحسابات')); }); }, [k]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(load, [load]);
  const fail = (e: unknown, m: string) => { const c = (e as Error).message; if (c === '401') onAuthFail(); else toast.err(c === '409' ? x('اسم المستخدم مستخدم من قبل') : m); };
  const when2 = (t: number) => (t ? new Date(t).toLocaleString(lang === 'en' ? 'en-GB' : 'ar-SA-u-ca-gregory', { dateStyle: 'medium', timeStyle: 'short' }) : '—');

  async function create() {
    if (!add || busy) return;
    if (!/^[a-z0-9_]{3,24}$/.test(add.username)) { toast.err(x('اسم المستخدم: 3 إلى 24 حرف إنجليزي صغير أو رقم أو _')); return; }
    if (!Object.keys(add.perms).length) { toast.err(x('اختر صلاحية واحدة على الأقل')); return; }
    setBusy(true);
    try { const r = await api<{ username: string; password: string }>('/admin/admins', { method: 'POST', key: k, body: JSON.stringify({ username: add.username, perms: add.perms }) }); setAdd(null); setTemp(r); load(); }
    catch (e) { fail(e, x('تعذّر إنشاء الحساب')); }
    setBusy(false);
  }
  async function patch(u: string, b: Record<string, unknown>, ok: string) {
    try { const r = await api<{ password?: string }>(`/admin/admins/${encodeURIComponent(u)}`, { method: 'PATCH', key: k, body: JSON.stringify(b) }); if (r.password) setTemp({ username: u, password: r.password }); else toast.ok(ok); load(); }
    catch (e) { fail(e, x('تعذّر تنفيذ العملية')); }
  }

  return (
    <div>
      <PageHead refresh={load} title={`${x('الإداريين')} (${rows.length})`} sub={x('أنشئ حسابات وحدد صلاحيات كل مشرف')} action={<button className={btnP} style={gradBtn} onClick={() => setAdd({ username: '', perms: {} })}>{x('+ مشرف جديد')}</button>} />
      <div className="flex flex-col gap-3">
        {rows.map((r) => (
          <Card key={r.username} className="p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span dir="ltr" className="text-[1.02rem] font-extrabold">{r.username}</span>
                  {r.role === 'owner' && <Badge tone="blue">{x('المشرف الرئيسي')}</Badge>}
                  {r.disabled && <Badge tone="gray">{x('موقوف')}</Badge>}
                  {r.locked && <Badge tone="red">{x('مقفل')}</Badge>}
                  {r.mustChange && r.role !== 'owner' && <Badge tone="amber">{x('كلمة مؤقتة')}</Badge>}
                </div>
                <div className="mt-1.5 flex flex-col gap-0.5 text-[.84rem]" style={{ color: 'var(--muted)' }}>
                  {r.role === 'owner' ? <span>{x('كل الصلاحيات')}</span> : permText(r.perms, x).map((t) => <span key={t}>{t}</span>)}
                  <span>{x('آخر دخول')}: {when2(r.lastLogin)}</span>
                </div>
              </div>
              {r.role === 'owner' && r.username !== meName && (
                <div className="flex flex-wrap items-center gap-2">
                  {r.locked && <button className={btnG} style={{ ...bd, color: '#27c27a' }} onClick={() => patch(r.username, { action: 'unlock' }, x('تم فتح الحساب'))}>{x('فتح الحساب')}</button>}
                  <button className={btnG} style={bd} onClick={() => { if (window.confirm(x('إنشاء كلمة مرور مؤقتة جديدة؟ ستنتهي جلساته الحالية'))) void patch(r.username, { action: 'reset' }, ''); }}>{x('كلمة مرور جديدة')}</button>
                </div>
              )}
              {r.role !== 'owner' && (
                <div className="flex flex-wrap items-center gap-2">
                  {r.locked && <button className={btnG} style={{ ...bd, color: '#27c27a' }} onClick={() => patch(r.username, { action: 'unlock' }, x('تم فتح الحساب'))}>{x('فتح الحساب')}</button>}
                  <button className={btnG} style={bd} onClick={() => setEdit({ username: r.username, perms: r.perms })}><PenI className="h-4 w-4" />{x('الصلاحيات')}</button>
                  <button className={btnG} style={bd} onClick={() => { if (window.confirm(x('إنشاء كلمة مرور مؤقتة جديدة؟ ستنتهي جلساته الحالية'))) void patch(r.username, { action: 'reset' }, ''); }}>{x('كلمة مرور جديدة')}</button>
                  <button className={btnG} style={{ ...bd, color: r.disabled ? '#27c27a' : '#ff6b7a' }} onClick={() => patch(r.username, { disabled: !r.disabled }, r.disabled ? x('تم تفعيل الحساب') : x('تم إيقاف الحساب'))}>{r.disabled ? x('تفعيل') : x('إيقاف')}</button>
                </div>
              )}
            </div>
          </Card>
        ))}
        {!rows.length && <Card className="p-8 text-center text-[.92rem] opacity-70">{x('جارٍ التحميل…')}</Card>}
      </div>

      {add && (
        <Drawer title={x('مشرف جديد')} onClose={() => setAdd(null)}>
          <label className="flex flex-col gap-2 text-[.85rem] font-semibold" style={{ color: 'var(--muted)' }}>{x('اسم المستخدم (إنجليزي، ما يتغير بعد الإنشاء)')}
            <input dir="ltr" autoFocus autoCapitalize="none" spellCheck={false} className={inp} style={{ ...bd, textAlign: 'start' }} value={add.username} onChange={(e) => setAdd({ ...add, username: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 24) })} placeholder="ahmed_news" />
          </label>
          <div className="mt-5 text-[.85rem] font-semibold" style={{ color: 'var(--muted)' }}>{x('الصلاحيات')}</div>
          <div className="mt-2"><PermGrid value={add.perms} onChange={(p) => setAdd({ ...add, perms: p })} /></div>
          <p className="mt-4 text-[.84rem]" style={{ color: 'var(--muted)' }}>{x('ستُنشأ له كلمة مرور مؤقتة تظهر لك مرة واحدة، ويغيّرها عند أول دخول')}</p>
          <button type="button" disabled={busy} className={`${btnP} mt-5 w-full`} style={gradBtn} onClick={create}>{busy ? x('جارٍ الإنشاء…') : x('إنشاء الحساب')}</button>
        </Drawer>
      )}
      {edit && (
        <Drawer title={`${x('الصلاحيات')} · ${edit.username}`} onClose={() => setEdit(null)}>
          <PermGrid value={edit.perms} onChange={(p) => setEdit({ ...edit, perms: p })} />
          <button type="button" className={`${btnP} mt-5 w-full`} style={gradBtn} onClick={() => { const e = edit; setEdit(null); void patch(e.username, { perms: e.perms }, x('تم حفظ الصلاحيات')); }}>{x('حفظ')}</button>
        </Drawer>
      )}
      {temp && <TempPw r={temp} onClose={() => setTemp(null)} />}
      <ImagesCard k={k} />
    </div>
  );
}

/** Owner tool: shrink the heavy PNG/JPG pictures already uploaded (same address, so every page keeps working; the originals are kept aside in storage). */
function ImagesCard({ k }: { k: string }) {
  const { x } = useX();
  const toast = useToast();
  const [list, setList] = useState<{ key: string; size: number }[] | null>(null);
  const [prog, setProg] = useState<{ done: number; total: number; saved: number; fail: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const HEAVY = 250 * 1024;
  const mb = (n: number) => (n / 1048576).toFixed(1);
  const heavy = (list ?? []).filter((o) => /\.(png|jpg)$/.test(o.key) && o.size > HEAVY);
  const all = (list ?? []).reduce((a, o) => a + o.size, 0);
  async function scan() {
    setBusy(true);
    try { setList(await api<{ key: string; size: number }[]>('/admin/images', { key: k })); setProg(null); }
    catch { toast.err(x('تعذّر فحص الصور')); }
    setBusy(false);
  }
  async function run() {
    if (busy || !heavy.length) return;
    setBusy(true);
    let saved = 0, fail = 0;
    setProg({ done: 0, total: heavy.length, saved, fail });
    for (let i = 0; i < heavy.length; i++) {
      const o = heavy[i];
      try {
        const src = await (await fetch(`/api/img/${o.key}?o=1`)).blob();
        const out = await shrinkImage(src, 1400);
        if (out.type === 'image/webp' && out.size < o.size * 0.8) {
          const fd = new FormData(); fd.append('file', out, 'image');
          const res = await fetch(`/api/admin/images?key=${o.key}`, { method: 'POST', headers: { authorization: `Bearer ${k}` }, body: fd });
          if (res.ok) saved += o.size - out.size; else fail++;
        }
      } catch { fail++; }
      setProg({ done: i + 1, total: heavy.length, saved, fail });
    }
    setBusy(false);
    toast.ok(x('انتهى تصغير الصور'));
    void scan().then(() => setProg({ done: heavy.length, total: heavy.length, saved, fail }));
  }
  return (
    <Card className="mt-6 p-5">
      <div className="text-[1.02rem] font-extrabold">{x('تحسين الصور القديمة')}</div>
      <p className="mt-1.5 text-[.88rem]" style={{ color: 'var(--muted)' }}>{x('يصغّر صور PNG وJPG الثقيلة التي رُفعت سابقاً (تبقى بالرابط نفسه، وتُحفظ نسخة من الأصل). هذا يسرّع الموقع كثيراً.')}</p>
      {list && <p className="mt-3 text-[.9rem]">{x('عدد الصور')}: {list.length} · {x('الحجم الكلي')}: {mb(all)} MB · {x('صور ثقيلة')}: <b>{heavy.length}</b> ({mb(heavy.reduce((a, o) => a + o.size, 0))} MB)</p>}
      {prog && <p className="mt-2 text-[.9rem]" role="status">{prog.done}/{prog.total} · {x('وفّرنا')} {mb(prog.saved)} MB{prog.fail ? ` · ${x('تعذّر')} ${prog.fail}` : ''}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" disabled={busy} className={btnG} style={bd} onClick={scan}>{busy && !prog ? x('جارٍ الفحص…') : x('فحص الصور')}</button>
        {!!heavy.length && <button type="button" disabled={busy} className={btnP} style={gradBtn} onClick={run}>{busy ? x('جارٍ التصغير… لا تغلق الصفحة') : x('تصغير الصور الثقيلة')}</button>}
      </div>
    </Card>
  );
}

/* ---------- Shell ---------- */
/** In-dashboard notifications: community tournaments waiting for review (works with no email at all). */
function usePending(k: string, on: boolean) {
  const [list, setList] = useState<Adm<Tournament>[]>([]);
  useEffect(() => {
    if (!on) return;
    let live = true;
    const load = () => { if (document.visibilityState === 'hidden') return; api<Adm<Tournament>[]>('/tournaments', { key: k }).then((r) => { if (live) setList(r.filter((t) => t.community?.review === 'pending' && t.published !== false)); }).catch(() => undefined); };
    load();
    const id = window.setInterval(load, 60000);
    document.addEventListener('visibilitychange', load);
    return () => { live = false; window.clearInterval(id); document.removeEventListener('visibilitychange', load); };
  }, [k, on]);
  return list;
}

function BellBtn({ n, onClick }: { n: number; onClick: () => void }) {
  const { x } = useX();
  return (
    <button type="button" onClick={onClick} className="pill relative" style={{ gap: '.4rem' }} aria-label={x('الإشعارات')}>
      <svg {...ic} strokeWidth={2} className="h-4 w-4" aria-hidden="true"><path d="M6 8a6 6 0 0112 0c0 7 3 8 3 8H3s3-1 3-8M10 20a2 2 0 004 0" /></svg>
      {n > 0 && <span className="absolute -end-1 -top-1 grid h-[1.15rem] min-w-[1.15rem] place-items-center rounded-full px-1 text-[.68rem] font-extrabold text-white" style={{ background: '#e5484d' }}>{n}</span>}
    </button>
  );
}

function BellDrawer({ list, onClose, go }: { list: Adm<Tournament>[]; onClose: () => void; go: () => void }) {
  const { x, lang } = useX();
  return (
    <Drawer title={x('الإشعارات')} onClose={onClose}>
      {!list.length && <p className="text-[.9rem]" style={{ color: 'var(--muted)' }}>{x('لا توجد إشعارات جديدة')}</p>}
      <div className="grid gap-2">
        {list.map((t) => (
          <button key={t.id} type="button" onClick={() => { onClose(); go(); }} className="rounded-xl border p-3 text-start" style={{ borderColor: 'var(--glass-b)' }}>
            <div className="text-[.78rem] font-bold" style={{ color: '#d49b1f' }}>{x('بطولة جديدة بانتظار المراجعة')}</div>
            <div className="mt-0.5 truncate font-extrabold">{t.name[lang] || t.name.ar || t.name.en}</div>
            {t.community?.organizer && <div className="text-[.8rem]" style={{ color: 'var(--muted)' }}>{t.community.organizer}</div>}
          </button>
        ))}
      </div>
    </Drawer>
  );
}

function AdminInner() {
  const { x } = useX();
  const [key, setKey] = useState(getKey);
  const [me, setMe] = useState<Me | null>(getMe);
  const [tab, setTab] = useState<Tab>('overview');
  const [menu, setMenu] = useState(false);
  const [pwOpen, setPwOpen] = useState(false);
  const [mailOpen, setMailOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const pick = (id: Tab) => { setTab(id); setMenu(false); window.scrollTo({ top: 0 }); };
  const clear = useCallback(() => { try { sessionStorage.removeItem(KEY); sessionStorage.removeItem(ME); } catch { /* ignore */ } setKey(''); setMe(null); }, []);
  const logout = useCallback(() => { if (key) void fetch('/api/admin/logout', { method: 'POST', headers: { authorization: `Bearer ${key}` } }).catch(() => undefined); clear(); }, [key, clear]);
  const onLogin = (token: string, m: Me) => { try { sessionStorage.setItem(KEY, token); } catch { /* ignore */ } saveMe(m); setKey(token); setMe(m); };
  // Re-read the account from the server (permissions may have changed) and drop dead sessions.
  useEffect(() => {
    if (!key) return;
    api<Me>('/admin/me', { key }).then((m) => { setMe((o) => { const n = { ...m, recovery: m.recovery ?? o?.recovery }; saveMe(n); return n; }); }).catch((e: Error) => { if (e.message === '401') clear(); });
  }, [key, clear]);
  const can = useCallback((sec: string, act: string) => !!me && (me.role === 'owner' || !!(me.perms as Record<string, string[] | undefined>)[sec]?.includes(act)), [me]);

  const pending = usePending(key, !!key && !!me && (me.role === 'owner' || !!(me.perms as Record<string, string[] | undefined>).tournaments?.length));
  const [shared, setShared] = useState<SharedT[]>([]);
  const loadShared = useCallback(() => {
    if (!key || !me || me.mustChange) return;
    api<SharedT[]>('/admin/shared', { key }).then((r) => setShared(Array.isArray(r) ? r : [])).catch(() => setShared([]));
  }, [key, me?.username, me?.mustChange]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(loadShared, [loadShared]);
  const landed = useRef(false);
  useEffect(() => { // an admin who only has shared tournaments lands on them
    if (landed.current || !me || !shared.length) return;
    landed.current = true;
    if (me.role !== 'owner' && !Object.values(me.perms as Record<string, string[] | undefined>).some((a) => a?.length)) setTab('shared');
  }, [shared.length, me?.username]); // eslint-disable-line react-hooks/exhaustive-deps
  const sn = useSectionNav(); // a hook: it must run before the early returns below (after sign-in the dashboard renders more hooks than the sign-in form did, and React stops with error #310)

  if (!key || !me) return <Login onDone={onLogin} />;
  if (me.mustChange) return <ForceChange k={key} me={me} onLogout={logout} onDone={() => { const n = { ...me, mustChange: false, recovery: false }; saveMe(n); setMe(n); }} />;

  const tabs = (Object.keys(TAB_LABEL) as Tab[]).filter((id) => id === 'overview' || ((id === 'admins' || id === 'log' || id === 'members') ? me.role === 'owner' : id === 'shared' ? shared.length > 0 && !can('tournaments', 'edit') : id === 'regs' ? can('regs', 'view') : id === 'servers' ? me.role === 'owner' || can('regs', 'approve') : !!(me.perms as Record<string, string[] | undefined>)[id]?.length || me.role === 'owner'));
  return (
    <ToastHost><PermCtx.Provider value={can}><OwnerCtx.Provider value={me.role === 'owner'}><div className="min-h-[100svh] overflow-x-clip lg:grid lg:grid-cols-[16.5rem_1fr]" style={{ backgroundColor: 'var(--bg)', color: 'var(--text)' }}>
      <aside className="hidden flex-col self-start overflow-y-auto border-e p-5 lg:sticky lg:top-0 lg:flex lg:h-[100svh]" style={{ borderColor: 'var(--glass-b)', background: 'var(--glass)' }}>
        <div className="flex items-center gap-2.5 px-2 pb-6 pt-1">
          <span className="grid h-10 w-10 place-items-center rounded-xl text-white" style={gradBtn}><span aria-hidden="true" className="inline-block h-5 w-5 bg-current" style={ninja} /></span>
          <div className="leading-tight"><div className="text-[1.05rem] font-extrabold">Plato AR</div><div className="text-[.78rem]" style={{ color: 'var(--muted)' }}>{x('لوحة التحكم')}</div></div>
        </div>
        {sn.tabs.length > 0 ? (
          <nav className="flex flex-col gap-1">
            <button type="button" onClick={() => sn.back?.()} className="mb-1 flex items-center gap-2 rounded-xl px-3.5 py-2 text-start text-[.85rem] font-semibold" style={{ color: 'var(--muted)' }}>{document.documentElement.dir === 'ltr' ? '← ' : '→ '}{sn.backLabel}</button>
            {sn.tabs.map((q) => (
              <button key={q.k} type="button" aria-current={sn.active === q.k ? 'page' : undefined} onClick={() => sn.pick(q.k)} className="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-start text-[.95rem] font-semibold transition"
                style={sn.active === q.k ? { color: '#fff', ...gradBtn } : { color: 'var(--muted)' }}>{q.label}</button>
            ))}
          </nav>
        ) : (
        <nav className="flex flex-col gap-1">
          {tabs.map((id) => {
            const I = TAB_ICON[id]; const on = tab === id;
            return (
              <button key={id} type="button" aria-current={on ? 'page' : undefined} onClick={() => setTab(id)} className="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-start text-[.95rem] font-semibold transition"
                style={on ? { color: '#fff', ...gradBtn } : { color: 'var(--muted)' }}>
                <I className="h-[18px] w-[18px]" />{x(TAB_LABEL[id])}
              </button>
            );
          })}
        </nav>
        )}
        <div className="mt-auto pt-6">
          <div className="mb-3 grid gap-2">
            <a href="/" className="pill !h-10 w-full justify-center" style={{ gap: '.4rem' }}><ArrowIcon className="h-4 w-4 -scale-x-100 rtl:scale-x-100" />{x('العودة للموقع')}</a>
            <button type="button" onClick={logout} className="pill !h-10 w-full justify-center" style={{ gap: '.4rem', color: '#ff6b7a', borderColor: 'rgba(255,107,122,.4)' }}><OutI className="h-4 w-4" />{x('تسجيل خروج')}</button>
          </div>
          <div className="rounded-xl border p-3" style={{ borderColor: 'var(--glass-b)' }}>
            <div dir="ltr" className="truncate text-[.92rem] font-extrabold">{me.username}</div>
            <div className="text-[.78rem]" style={{ color: 'var(--muted)' }}>{me.role === 'owner' ? x('المشرف الرئيسي') : x('مشرف')}</div>
            <button type="button" onClick={() => setPwOpen(true)} className="mt-2 text-[.82rem] font-semibold underline-offset-2 hover:underline" style={{ color: 'var(--muted)' }}>{x('تغيير كلمة المرور')}</button>
            <button type="button" onClick={() => setMailOpen(true)} className="mt-1 block text-[.82rem] font-semibold underline-offset-2 hover:underline" style={{ color: 'var(--muted)' }}>{x('البريد الإلكتروني للإشعارات')}</button>
          </div>
        </div>
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b px-4 py-3 sm:px-8" style={{ background: 'var(--nav-solid)', borderColor: 'var(--glass-b)', backdropFilter: 'blur(14px)' }}>
          <div className="flex min-w-0 items-center gap-2.5 lg:hidden">
            <button type="button" onClick={() => setMenu((v) => !v)} aria-expanded={menu} aria-label={x('القائمة')} className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border" style={bd}>
              {menu ? <XI className="h-5 w-5" /> : <svg {...ic} strokeWidth={2.2} className="h-5 w-5" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>}
            </button>
            <span className="truncate text-[1rem] font-extrabold">{x(TAB_LABEL[tab])}</span>
          </div>
          <div className="hidden text-[.9rem] font-semibold lg:block" style={{ color: 'var(--muted)' }}>{x(TAB_LABEL[tab])}</div>
          <div className="flex shrink-0 items-center gap-2">
            <button type="button" onClick={logout} className="pill lg:hidden" style={{ gap: '.4rem' }} aria-label={x('تسجيل خروج')}><OutI className="h-4 w-4" /></button>
            {tabs.includes('tournaments') && <BellBtn n={pending.length} onClick={() => setBellOpen(true)} />}
            <AdThemeBtn />
            <LanguageSwitcher />
          </div>
        </header>
        {menu && (
          <div className="lg:hidden">
            <div className="fixed inset-0 top-[4.1rem] z-20 bg-black/55 backdrop-fade" onClick={() => setMenu(false)} aria-hidden="true" />
            <nav className="menu-pop fixed inset-x-3 top-[4.6rem] z-30 flex flex-col gap-1 rounded-2xl border p-2.5 shadow-2xl" style={{ background: 'var(--dialog)', borderColor: 'var(--glass-b)' }}>
              {tabs.map((id) => {
                const I = TAB_ICON[id]; const on = tab === id;
                return (
                  <button key={id} type="button" aria-current={on ? 'page' : undefined} onClick={() => pick(id)} className="flex items-center gap-3 rounded-xl px-4 py-3 text-start text-[1rem] font-semibold transition"
                    style={on ? { color: '#fff', ...gradBtn } : { color: 'var(--text)' }}>
                    <I className="h-5 w-5" />{x(TAB_LABEL[id])}
                  </button>
                );
              })}
              <div className="my-1 border-t" style={{ borderColor: 'var(--glass-b)' }} />
              <button type="button" onClick={() => { setMenu(false); setPwOpen(true); }} className="flex items-center gap-3 rounded-xl px-4 py-3 text-start text-[1rem] font-semibold" style={{ color: 'var(--muted)' }}><LockI className="h-5 w-5" /><span dir="ltr">{me.username}</span> · {x('تغيير كلمة المرور')}</button>
              <button type="button" onClick={() => { setMenu(false); setMailOpen(true); }} className="flex items-center gap-3 rounded-xl px-4 py-3 text-start text-[1rem] font-semibold" style={{ color: 'var(--muted)' }}><LockI className="h-5 w-5" />{x('البريد الإلكتروني للإشعارات')}</button>
              <a href="/" className="flex items-center gap-3 rounded-xl px-4 py-3 text-[1rem] font-semibold" style={{ color: 'var(--muted)' }}><ArrowIcon className="h-5 w-5 -scale-x-100 rtl:scale-x-100" />{x('العودة للموقع')}</a>
            </nav>
          </div>
        )}
        <main className="mx-auto max-w-[68rem] px-4 py-6 sm:px-8 sm:py-8">
          <div key={tab} className="admin-page">
          {tab === 'overview' && <OverviewTab k={key} go={pick} owner={me.role === 'owner'} />}
          {tab === 'news' && <NewsTab k={key} onAuthFail={logout} />}
          {tab === 'tournaments' && <TournamentsTab k={key} onAuthFail={logout} />}
          {tab === 'shared' && <SharedTab k={key} rows={shared} reload={loadShared} onAuthFail={logout} />}
          {tab === 'games' && <GamesTab k={key} onAuthFail={logout} />}
          {tab === 'regs' && <RegsTab k={key} onAuthFail={logout} />}
          {tab === 'servers' && <ServersTab k={key} isOwner={me.role === 'owner'} onAuthFail={logout} />}
          {tab === 'members' && me.role === 'owner' && <MembersTab k={key} onAuthFail={logout} />}
          {tab === 'admins' && me.role === 'owner' && <AdminsTab k={key} onAuthFail={logout} meName={me.username} />}
          {tab === 'log' && me.role === 'owner' && <LogTab k={key} onAuthFail={logout} />}
          </div>
        </main>
      </div>
      {pwOpen && <PwDrawer k={key} me={me} onClose={() => setPwOpen(false)} />}
      {bellOpen && <BellDrawer list={pending} onClose={() => setBellOpen(false)} go={() => pick('tournaments')} />}
      {mailOpen && <EmailDrawer k={key} onClose={() => setMailOpen(false)} />}
    </div></OwnerCtx.Provider></PermCtx.Provider></ToastHost>
  );
}

export default function AdminPage() {
  const [theme, toggle] = useAdTheme();
  return <AdCtx.Provider value={{ theme, toggle }}><AdminInner /></AdCtx.Provider>;
}

Object.assign(EN, {"الإشعارات": "Notifications", "لا توجد إشعارات جديدة": "No new notifications", "بطولة جديدة بانتظار المراجعة": "New tournament awaiting review", "البريد الإلكتروني للإشعارات": "Notification email", "تم حفظ البريد الإلكتروني": "Email saved", "البريد الإلكتروني غير صحيح": "That email looks wrong", "تعذّر الحفظ (تأكد من إضافة عمود البريد الإلكتروني في قاعدة البيانات)": "Could not save (make sure the email column was added to the database)", "يصلك على هذا البريد تنبيه عند إرسال بطولة جديدة للمراجعة. اختياري: اتركه فارغاً وسترى الإشعارات داخل لوحة الإدارة فقط (الجرس).": "You get an alert at this email when a new tournament is sent for review. Optional: leave it empty and you will see notifications inside the admin panel only (the bell).", "البريد الإلكتروني": "Email"});
Object.assign(EN, {"معلومات البطولة": "Tournament info", "حفظ معلومات البطولة": "Save tournament info", "تطبيق النظام": "Apply format", "تغيير النظام يمسح النتائج الحالية. متأكد؟": "Changing the format clears the current results. Sure?", "اكتب اسم البطولة أولاً": "Enter the tournament name first", "إنشاء البطولة": "Create tournament"});
Object.assign(EN, {"البطولة منشورة": "Tournament is published", "البطولة غير منشورة": "Tournament is not published", "تظهر الآن للزوار في الموقع. اضغط لإخفائها": "Visible to visitors on the site. Tap to hide it", "مخفية عن الزوار. اضغط لنشرها في الموقع": "Hidden from visitors. Tap to publish it on the site"});
Object.assign(EN, {"بطولات مشتركة معي": "Shared with me", "بطولات أضافك المشرف الرئيسي للتحرير فيها": "Tournaments the main admin added you to edit", "لم تُضف إلى أي بطولة بعد.": "You have not been added to any tournament yet.", "فتح": "Open", "المحررون": "Editors", "نظام القرعة": "Bracket format", "لم يُضف أحد بعد.": "Nobody added yet.", "إضافة محرر": "Add an editor", "أدمن": "Admin", "عضو": "Member", "عضو من الموقع": "Site member", "إزالة": "Remove", "إزالة هذا المحرر من البطولة؟": "Remove this editor from the tournament?", "اكتب اسم المستخدم": "Enter the username", "اكتب اسم المستخدم (يوزر الأدمن)": "Enter the admin username", "أضف أدمن آخر أو عضواً من الموقع ليعمل معك على هذه البطولة، وحدد له الصلاحيات بالـ check. النشر والحذف وإضافة المحررين لك وحدك.": "Add another admin or a site member to work on this tournament with you, and tick what they may do. Publishing, deleting and adding editors stay with you.", "العضو يفتح البطولة من أداة المنظمين في الموقع (الشجرة ورابط التسجيل والمسجلون فقط). معلومات البطولة تبقى هنا.": "The member opens it from the organisers' tool on the site (bracket, registration link and registrants only). The tournament details stay here.", "الشجرة (النتائج واللاعبون)": "Bracket (results & players)", "المسجلون وإجاباتهم": "Registrants & their answers", "اسم المستخدم غير صالح": "Invalid username", "اسم المستخدم غير صالح: حروف إنجليزية وأرقام و _ فقط": "Invalid username: English letters, digits and _ only", "لم يتم العثور على حساب بهذا الاسم": "No account with that username", "هذا هو المشرف الرئيسي وعنده كل الصلاحيات": "This is the main admin, who has every permission", "هذا الحساب موقوف": "This account is disabled", "اختر صلاحية واحدة على الأقل": "Pick at least one permission", "وصلت الحد الأقصى للمحررين (10)": "You reached the limit of 10 editors", "هذه البطولة ما فيها قرعة بعد، أنشئ القرعة أولاً": "This tournament has no bracket yet: create it first", "هذه الميزة تحتاج تحديث قاعدة البيانات (جدول tournament_editors في schema.sql)": "This feature needs the database update (the tournament_editors table in schema.sql)", "ليس لديك صلاحية لهذا الإجراء": "You do not have permission for this action", "إضافة محرر لبطولة": "Editor added to a tournament", "تعديل صلاحيات محرر بطولة": "Tournament editor permissions changed", "إزالة محرر من بطولة": "Editor removed from a tournament"});
Object.assign(EN, {"الشجرة": "Bracket", "ألغى المنظّم النشر": "Organizer unpublished it", "رابط التسجيل": "Registration link", "إضافة لاعبين": "Add players", "تغيير الأماكن بعد بدء المباريات يمسح النتائج الحالية (ويمكنك التراجع). هل أنت متأكد؟": "Changing places after matches started clears the current results (Undo brings them back). Sure?"});
