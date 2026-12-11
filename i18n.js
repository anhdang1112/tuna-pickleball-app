/* English / Vietnamese texts. The English text is the key: t('Save') gives 'Lưu' in Vietnamese.
   L`${n} players` builds the key '{0} players' from the template and fills in the values.
   Loaded before logic.js in the browser (window.I18N) and with require() in Node tests. */
(function (root) {
  'use strict';

  // Vietnamese: short, neutral (no anh/chị), the words club players use. Same {0}… placeholders
  // and HTML tags as the English key (checked by tests/i18n.test.js).
  const VI = {
    /* ---------- Navigation, common words ---------- */
    'Sessions': 'Buổi chơi',
    'Dashboard': 'Tổng quan',
    'Members': 'Thành viên',
    'Settings': 'Cài đặt',
    'Main navigation': 'Điều hướng chính',
    'Account and settings': 'Tài khoản và cài đặt',
    'Group': 'Nhóm',
    'Switch or create group': 'Đổi hoặc tạo nhóm',
    'Language': 'Ngôn ngữ',
    'Add': 'Thêm',
    'Back': 'Quay lại',
    'Cancel': 'Huỷ',
    'Clear': 'Xoá',
    'Clear all': 'Xoá hết',
    'Close': 'Đóng',
    'Delete': 'Xoá',
    'Deleted': 'Đã xoá',
    'Remove': 'Bỏ',
    'Save': 'Lưu',
    'Saved': 'Đã lưu',
    'Save changes': 'Lưu thay đổi',
    'Pick': 'Chọn',
    'choose': 'chọn',
    'choose later': 'chọn sau',
    'none': 'không có',
    'none yet': 'chưa có',
    'Optional': 'Không bắt buộc',
    'Required': 'Bắt buộc',
    'Open': 'Mở',
    'Current': 'Đang mở',
    'Loading…': 'Đang tải…',
    'Try again': 'Thử lại',
    'Check again': 'Kiểm tra lại',
    'Download': 'Tải về',
    'Date': 'Ngày',
    'Venue': 'Sân',
    'Name': 'Tên',
    'Today': 'Hôm nay',
    'Start': 'Bắt đầu',
    'You': 'Bạn',
    'you': 'bạn',
    'Privacy': 'Quyền riêng tư',
    'e.g. Cau Giay Court': 'VD: Sân Cầu Giấy',
    'e.g. Tuna': 'VD: Tuna',
    'e.g. Sunday Crew': 'VD: Hội Chủ nhật',
    'Pickleball Group': 'Nhóm Pickleball',
    '{0} {1}': '{0}/{1}', // month + year: "Tháng 12/2026"

    /* ---------- Counting words (Vietnamese has no plural) ---------- */
    'match': 'trận',
    'matches': 'trận',
    'player': 'người',
    'players': 'người',
    'session': 'buổi',
    'sessions': 'buổi',
    'win': 'thắng',
    'wins': 'thắng',
    '{0} matches': '{0} trận',

    /* ---------- Months and weekdays ---------- */
    'January': 'Tháng 1', 'February': 'Tháng 2', 'March': 'Tháng 3', 'April': 'Tháng 4',
    'May': 'Tháng 5', 'June': 'Tháng 6', 'July': 'Tháng 7', 'August': 'Tháng 8',
    'September': 'Tháng 9', 'October': 'Tháng 10', 'November': 'Tháng 11', 'December': 'Tháng 12',
    'Sun': 'CN', 'Mon': 'T2', 'Tue': 'T3', 'Wed': 'T4', 'Thu': 'T5', 'Fri': 'T6', 'Sat': 'T7',
    'This month': 'Tháng này',
    'This year': 'Năm nay',
    'All time': 'Tất cả',

    /* ---------- Session list ---------- */
    'Live': 'Đang chơi',
    'No venue yet': 'Chưa có sân',
    'Session': 'Buổi chơi',
    'Start by adding players in the Members tab.': 'Bắt đầu bằng cách thêm người chơi ở tab Thành viên.',
    'New session': 'Buổi mới',
    'Start today’s session': 'Bắt đầu buổi hôm nay',
    'No sessions yet.': 'Chưa có buổi chơi nào.',
    'Closed': 'Đã chốt',
    'No players': 'Chưa có người chơi',
    'No costs yet': 'Chưa có chi phí',
    'All paid': 'Đã trả đủ',
    '{0} unpaid': '{0} chưa trả',

    /* ---------- One session ---------- */
    'All sessions': 'Tất cả buổi chơi',
    'Session closed': 'Đã chốt buổi',
    'no more changes': 'không sửa được nữa',
    'Reopen': 'Mở lại',
    'Players ({0})': 'Người chơi ({0})',
    'Matches ({0})': 'Trận ({0})',
    'Summary': 'Tổng kết',
    'Costs': 'Chi phí',
    'Delete this session': 'Xoá buổi chơi này',
    'Removes its players, matches and costs. Ratings are recalculated.': 'Xoá luôn người chơi, trận và chi phí của buổi. Điểm sẽ được tính lại.',
    'Created by mistake? This one is empty, so it is safe to delete.': 'Tạo nhầm? Buổi này còn trống nên xoá được.',
    '{0} playing. Tap a name to add or remove someone.': '{0} người đang chơi. Chạm vào tên để thêm hoặc bỏ.',
    'Someone new? Type their name': 'Người mới? Nhập tên',
    'Someone new? Ask an admin to add them on the Members tab.': 'Có người mới? Nhờ quản trị viên thêm ở tab Thành viên.',
    'No members yet.': 'Chưa có thành viên.',

    /* ---------- Matches tab ---------- */
    'No matches in this session.': 'Buổi này không có trận nào.',
    'Up next (singles) – longest wait first, balanced teams': 'Trận tiếp (đánh đơn) – ai chờ lâu nhất vào trước, chia đội cân bằng',
    'Up next (doubles) – longest wait first, balanced teams': 'Trận tiếp (đánh đôi) – ai chờ lâu nhất vào trước, chia đội cân bằng',
    'Waiting: {0}': 'Đang chờ: {0}',
    'Record this match': 'Ghi trận này',
    'Add at least {0} players on the Players tab to build the queue.': 'Thêm ít nhất {0} người ở tab Người chơi để xếp lượt.',
    'Add players on the Players tab and the app will line up who plays next.': 'Thêm người chơi ở tab Người chơi, app sẽ xếp lượt ai vào sân tiếp.',
    'Record result': 'Ghi kết quả',
    'Team {0}': 'Đội {0}',
    'Won': 'Thắng',
    'Singles': 'Đánh đơn',
    'Doubles': 'Đánh đôi',

    /* ---------- Record a match ---------- */
    'not played': 'chưa chơi',
    'Minus 1 point': 'Trừ 1 điểm',
    'Plus 1 point': 'Cộng 1 điểm',
    'Team {0} won': 'Đội {0} thắng',
    'Edit match': 'Sửa trận',
    'Match {0}': 'Trận {0}',
    'Edit result': 'Sửa kết quả',
    'Line-up': 'Đội hình',
    '{0}/{1} players': '{0}/{1} người',
    'TEAM A': 'ĐỘI A',
    'TEAM B': 'ĐỘI B',
    'Tap a spot on the court, then pick a player below. Tap a name again to remove it.': 'Chạm vào một ô trên sân, rồi chọn người chơi bên dưới. Chạm lại tên để bỏ.',
    'Suggest from queue': 'Gợi ý theo lượt',
    'Same line-up as last match': 'Giữ đội hình trận trước',
    'Score': 'Tỉ số',
    'Game to': 'Đánh tới',
    '(can still be saved)': '(vẫn lưu được)',
    'Who won?': 'Đội nào thắng?',
    'Set from the score': 'Theo tỉ số',
    'Save & record next': 'Lưu & ghi trận tiếp',
    'Pick all the players first': 'Chọn đủ người chơi trước',
    'The score is tied – fix the score': 'Tỉ số đang hoà – sửa lại tỉ số',
    'Choose the winning team': 'Chọn đội thắng',
    'All spots are filled – tap a spot on the court to swap': 'Đã đủ người – chạm vào một ô trên sân để đổi',
    'Not enough players in this session': 'Buổi này chưa đủ người chơi',
    'Match saved': 'Đã lưu trận',
    'Saved – next match lined up': 'Đã lưu – đã xếp trận tiếp',
    'Delete this match? Everyone’s ratings will be recalculated.': 'Xoá trận này? Điểm của mọi người sẽ được tính lại.',
    'Match deleted': 'Đã xoá trận',
    // logic.js checkScore
    'The score is tied – no winner yet.': 'Tỉ số đang hoà – chưa có đội thắng.',
    'The winning team has not reached {0} points.': 'Đội thắng chưa đạt {0} điểm.',
    'A game must be won by 2 points.': 'Phải thắng cách 2 điểm.',
    'Past {0} points the game ends as soon as one team leads by 2 (e.g. {1}-{2}).': 'Quá {0} điểm thì ván kết thúc ngay khi một đội dẫn 2 điểm (VD: {1}-{2}).',

    /* ---------- Summary / closing ---------- */
    'Matches': 'Trận',
    'Players': 'Người chơi',
    'Total': 'Tổng',
    'Per player': 'Mỗi người',
    'Share summary image': 'Chia sẻ ảnh tổng kết',
    'New badges this session': 'Huy hiệu mới trong buổi',
    'Session standings': 'Xếp hạng buổi',
    'Tied': 'Đồng hạng',
    'No matches in this session yet.': 'Buổi này chưa có trận nào.',
    '{0} · point diff {1}': '{0} · hiệu số {1}',
    'Ranked by win %, then wins, then point difference. Equal on all three means tied.': 'Xếp theo % thắng, rồi số trận thắng, rồi hiệu số. Bằng cả ba thì đồng hạng.',
    'Close session': 'Chốt buổi',
    "Once closed, this session's scores, attendance and payments are locked and nobody can change them (an admin can still reopen it if needed).":
      'Sau khi chốt, tỉ số, điểm danh và tiền của buổi bị khoá, không ai sửa được (quản trị viên vẫn mở lại được nếu cần).',
    "Once closed, this session's scores, attendance and payments are locked and nobody can change them.":
      'Sau khi chốt, tỉ số, điểm danh và tiền của buổi bị khoá, không ai sửa được.',
    'An admin or the court booker closes the session.': 'Quản trị viên hoặc người đặt sân sẽ chốt buổi.',
    '{0} match recorded': 'Đã ghi {0} trận',
    '{0} matches recorded': 'Đã ghi {0} trận',
    'No matches recorded yet': 'Chưa ghi trận nào',
    'Costs: {0}': 'Chi phí: {0}',
    'No costs entered yet': 'Chưa nhập chi phí',
    'Share per player not calculated yet': 'Chưa chia tiền mỗi người',
    '{0} still to pay: {1}': '{0} người chưa trả: {1}',
    'Everyone has paid': 'Mọi người đã trả đủ',
    'Close this session? Scores, attendance and payments will be locked and nobody can change them.': 'Chốt buổi này? Tỉ số, điểm danh và tiền sẽ bị khoá, không ai sửa được.',
    'Session closed 🔒': 'Đã chốt buổi 🔒',
    'Reopen this session for editing? Remember to close it again when you are done.': 'Mở lại buổi này để sửa? Sửa xong nhớ chốt lại.',
    'Session reopened': 'Đã mở lại buổi',
    'This session is closed and cannot be changed': 'Buổi này đã chốt, không sửa được',

    /* ---------- Costs ---------- */
    'Item': 'Khoản chi',
    'Court fee': 'Tiền sân',
    'Drinks': 'Nước',
    'Balls': 'Bóng',
    'Booker': 'Người đặt sân',
    'Paid': 'Đã trả',
    'Mark as paid': 'Đánh dấu đã trả',
    'Court booker (receives payment)': 'Người đặt sân (nhận tiền)',
    'This player has no bank details yet. Add them in the Members tab to generate QR codes.': 'Người này chưa có tài khoản ngân hàng. Thêm ở tab Thành viên để tạo mã QR.',
    'Only an admin or the court booker can edit costs.': 'Chỉ quản trị viên hoặc người đặt sân được sửa chi phí.',
    '{0} · each <b>{1}</b>': '{0} · mỗi người <b>{1}</b>',
    'No players in this session yet.': 'Buổi này chưa có người chơi.',
    'Copy payment reminder ({0} unpaid)': 'Sao chép lời nhắc trả tiền ({0} chưa trả)',
    'Pay {0}': 'Trả tiền cho {0}',
    'VietQR code': 'Mã VietQR',
    'Amount': 'Số tiền',
    'Reference:': 'Nội dung CK:',
    'No court booker chosen, or they have no bank details yet.': 'Chưa chọn người đặt sân, hoặc người đó chưa có tài khoản ngân hàng.',
    '{0} has paid': '{0} đã trả',
    // Payment reminder copied into the group chat
    '🏓 Court fee {0}: {1} each': '🏓 Tiền sân {0}: {1} mỗi người',
    'pay {0}': 'chuyển cho {0}',
    'Still to pay: {0}': 'Chưa trả: {0}',
    'Copied – paste it into your group chat': 'Đã sao chép – dán vào nhóm chat',
    'Copy this text:': 'Sao chép đoạn này:',

    /* ---------- New session ---------- */
    'New player’s name': 'Tên người mới',
    'Same as last session': 'Giống buổi trước',
    'No members yet – add the first players below.': 'Chưa có thành viên – thêm người chơi đầu tiên bên dưới.',
    'Tap in the order people arrive – the number decides who waits longest for the first games.': 'Chạm theo thứ tự mọi người đến – số thứ tự quyết định ai chờ lâu nhất ở những trận đầu.',
    'Create session': 'Tạo buổi',
    'Create session · {0} players': 'Tạo buổi · {0} người',
    'Type the new player’s name': 'Nhập tên người mới',
    'This name is already in the group – pick it from the list': 'Tên này đã có trong nhóm – chọn trong danh sách',
    'This name is already in the group – tap it in the list': 'Tên này đã có trong nhóm – chạm vào tên trong danh sách',
    '{0} added': 'Đã thêm {0}',
    'Pick a date': 'Chọn ngày',
    'No players picked. Create the session anyway? You can add them later on the Players tab.': 'Chưa chọn người chơi. Vẫn tạo buổi? Có thể thêm sau ở tab Người chơi.',
    'Session created': 'Đã tạo buổi',
    // Delete a session
    'costs of {0}': 'chi phí {0}',
    'Delete the session on {0} at {1}?': 'Xoá buổi chơi ngày {0} tại {1}?',
    'Delete the session on {0}?': 'Xoá buổi chơi ngày {0}?',
    'This also deletes {0}.': 'Sẽ xoá luôn {0}.',
    'Ratings will be recalculated.': 'Điểm sẽ được tính lại.',
    'This cannot be undone.': 'Không thể hoàn tác.',
    'Session deleted': 'Đã xoá buổi',

    /* ---------- Dashboard ---------- */
    'Rank': 'Hạng',
    'Unranked': 'Chưa xếp hạng',
    'Rating': 'Điểm',
    'W–L': 'T–B',
    '{0}W – {1}L': '{0}T – {1}B',
    'W{0}': 'T{0}',
    'L{0}': 'B{0}',
    'Streak': 'Chuỗi',
    'best {0}': 'dài nhất {0}',
    'Top rating': 'Điểm cao nhất',
    'Hot streak': 'Đang thắng liền',
    '{0} wins in a row': 'Thắng {0} trận liền',
    'Most active': 'Chăm chỉ nhất',
    'Best pair': 'Cặp ăn ý',
    'won {0} of {1}': 'thắng {0}/{1}',
    'lost {0} of {1}': 'thua {0}/{1}',
    'Biggest win': 'Thắng đậm nhất',
    '{0} rating': '{0} điểm',
    'Same rating – ranked by head-to-head': 'Bằng điểm – xếp theo đối đầu',
    'Court fees': 'Tiền sân',
    'Highlights': 'Nổi bật',
    'Leaderboard': 'Bảng xếp hạng',
    'Sort by': 'Xếp theo',
    'Win %': '% thắng',
    'Wins': 'Thắng',
    'Nobody has played enough matches in this period.': 'Chưa ai chơi đủ số trận trong thời gian này.',
    'Unranked (need {0} matches): {1}': 'Chưa xếp hạng (cần {0} trận): {1}',

    /* ---------- Player card ---------- */
    '{0} rating · {1}': '{0} điểm · {1}',
    'Points for–against': 'Điểm được–mất',
    'Point diff': 'Hiệu số',
    'Current streak': 'Chuỗi hiện tại',
    'Best win streak': 'Chuỗi thắng dài nhất',
    'Badges': 'Huy hiệu',
    'Best partner: {0}': 'Cặp ăn ý: {0}',
    'Nemesis: {0}': 'Khắc tinh: {0}',
    'Head-to-head vs': 'Đối đầu với',
    'Play a few more matches to see the rating chart.': 'Chơi thêm vài trận để xem biểu đồ điểm.',
    'Rating over {0} matches: {1} → <b>{2}</b> · touch the chart to see each match': 'Điểm qua {0} trận: {1} → <b>{2}</b> · chạm vào biểu đồ để xem từng trận',

    /* ---------- Badges (logic.js BADGES: playful names stay in English, descriptions translated) ---------- */
    'First Serve': 'First Serve',
    'Warmed Up': 'Warmed Up',
    'Grinder': 'Grinder',
    'Centurion': 'Centurion',
    'On Fire': 'On Fire',
    'Unstoppable': 'Unstoppable',
    'Kitchen King': 'Kitchen King',
    'Flawless': 'Flawless',
    'Donut': 'Donut',
    'Dynamic Duo': 'Dynamic Duo',
    'Regular': 'Regular',
    'Elite': 'Elite',
    'Play your first match': 'Chơi trận đầu tiên',
    'Play 10 matches': 'Chơi 10 trận',
    'Play 50 matches': 'Chơi 50 trận',
    'Play 100 matches': 'Chơi 100 trận',
    'Win 3 matches in a row': 'Thắng 3 trận liền',
    'Win 5 matches in a row': 'Thắng 5 trận liền',
    'Finish first in a session (3+ matches)': 'Đứng nhất một buổi (từ 3 trận)',
    'Win every match in a session (3+ matches)': 'Thắng mọi trận trong một buổi (từ 3 trận)',
    'Win without the other team scoring a point': 'Thắng trắng, đối thủ không ghi được điểm nào',
    'Play 10 matches with the same partner': 'Chơi 10 trận với cùng một đồng đội',
    'Attend 10 sessions': 'Tham gia 10 buổi',
    'Reach a 1200 rating': 'Đạt 1200 điểm',

    /* ---------- Share image ---------- */
    'Summary image': 'Ảnh tổng kết',
    'Session summary image': 'Ảnh tổng kết buổi chơi',
    'Creating image…': 'Đang tạo ảnh…',
    'Share (Messenger, Zalo…)': 'Chia sẻ (Messenger, Zalo…)',
    'Copy image': 'Sao chép ảnh',
    'Share opens Messenger or Zalo directly on your phone.': 'Nút Chia sẻ mở thẳng Messenger hoặc Zalo trên điện thoại.',
    'Copy the image, then paste it (Ctrl+V) into a Messenger chat.': 'Sao chép ảnh rồi dán (Ctrl+V) vào khung chat Messenger.',
    'Image copied – paste it into Messenger': 'Đã sao chép ảnh – dán vào Messenger',
    'This device can’t copy images – use Download instead': 'Thiết bị này không sao chép ảnh được – hãy dùng Tải về',
    'Could not share: {0}': 'Không chia sẻ được: {0}',
    'Could not create the image: {0}': 'Không tạo được ảnh: {0}',
    'Top of the day': 'Top của ngày',
    'Standings': 'Xếp hạng',
    'Results': 'Kết quả',
    '… and {0} more': '… và {0} trận nữa',
    'New badges': 'Huy hiệu mới',
    'Provisional – session not closed yet': 'Tạm tính – buổi chưa chốt',

    /* ---------- Members ---------- */
    'Admin': 'Admin',
    'admin': 'quản trị viên',
    'Member': 'Thành viên',
    'member': 'thành viên',
    'Signed in': 'Đã đăng nhập',
    'inactive': 'ngừng hoạt động',
    'Add member': 'Thêm thành viên',
    'Copy invite link': 'Sao chép link mời',
    'Tap your name to pick your icon or add your bank account.': 'Chạm vào tên mình để chọn biểu tượng hoặc thêm tài khoản ngân hàng.',
    'Members ({0})': 'Thành viên ({0})',
    '{0} signed in': '{0} đã đăng nhập',
    'Use my initial': 'Dùng chữ cái đầu',
    'Your icon': 'Biểu tượng',
    'Edit': 'Sửa',
    'Cool': 'Ngầu',
    'Tap to switch or create a group': 'Chạm để đổi hoặc tạo nhóm',
    'Tap to rename': 'Chạm để đổi tên',
    'Tap to switch group · {0} groups': 'Chạm để đổi nhóm · {0} nhóm',
    'Me': 'Cá nhân',
    'Your account is not linked to a player in this group yet. Ask an admin to approve your join request.': 'Tài khoản của bạn chưa gắn với tên nào trong nhóm. Nhờ admin duyệt yêu cầu tham gia nhé.',
    'Personal numbers need the online version with sign-in.': 'Số liệu cá nhân cần bản online có đăng nhập.',
    'You owe': 'Bạn cần trả',
    'Nothing': 'Không nợ',
    'Owed to you': 'Người khác nợ bạn',
    'as the court booker': 'khi bạn đặt sân',
    'W': 'T',
    'L': 'B',
    'with': 'cùng',
    'vs': 'gặp',
    'Best partner': 'Cặp ăn ý nhất',
    'Nemesis': 'Khắc tinh',
    'Recent matches': 'Trận gần đây',
    'of {0}': 'trên {0}',
    'Pay {0} to {1}': 'Trả {0} cho {1}',
    'Install app': 'Cài app về máy',
    'Install Kitchen King': 'Cài Kitchen King',
    'Rename group': 'Đổi tên nhóm',
    'This group': 'Nhóm này',
    'Type a group name': 'Nhập tên nhóm',
    'Group name saved': 'Đã lưu tên nhóm',
    'Got it': 'Đã hiểu',
    'App installed – open it from your home screen': 'Đã cài app – mở từ màn hình chính',
    'On iPhone / iPad, open this page in <b>Safari</b>, then:': 'Trên iPhone / iPad, mở trang này bằng <b>Safari</b>, rồi:',
    'Tap the <b>Share</b> button <span class="ios-share">⬆</span> at the bottom (or top) of Safari.': 'Chạm nút <b>Chia sẻ</b> <span class="ios-share">⬆</span> ở dưới (hoặc trên) Safari.',
    'Scroll down and tap <b>Add to Home Screen</b>.': 'Kéo xuống, chạm <b>Thêm vào MH chính</b>.',
    'Tap <b>Add</b>. The app opens full screen from its icon, like any other app.': 'Chạm <b>Thêm</b>. Từ giờ mở app bằng biểu tượng trên màn hình, toàn màn hình như app thường.',
    'Cute': 'Dễ thương',
    'Colour': 'Màu',
    'Colour {0}': 'Màu {0}',
    'My Profile': 'Hồ sơ của tôi',
    'Update Profile': 'Cập nhật hồ sơ',
    'Bank account for payments': 'Tài khoản nhận tiền',
    'Used when this player books the court.': 'Dùng khi người này đặt sân.',
    'Bank': 'Ngân hàng',
    'Account number': 'Số tài khoản',
    'Account holder': 'Chủ tài khoản',
    'Active': 'Còn hoạt động',
    'Guest': 'Khách',
    'this month': 'tháng này',
    'this year': 'năm nay',
    'overall': 'tổng',
    'in {0}/{1}': 'tháng {0}/{1}',
    'in {0}': 'năm {0}',
    'Earlier': 'Trước',
    'Later': 'Sau',
    'Player': 'Người chơi',
    'Guest: plays and pays, not on the leaderboard': 'Khách: vẫn chơi và chia tiền, không lên bảng xếp hạng',
    'Guest (plays and pays, but is not on the leaderboard, highlights or badges)': 'Khách (vẫn chơi và chia tiền, nhưng không lên bảng xếp hạng, mục nổi bật hay huy hiệu)',
    'Guests are not ranked and do not earn badges. Untick Guest on the Members tab to make them a regular player.': 'Khách không được xếp hạng và không nhận huy hiệu. Bỏ tick Khách ở tab Thành viên để thành người chơi chính thức.',
    '{0} added as a guest': 'Đã thêm khách {0}',
    'Admin (edit costs, delete matches, manage members)': 'Quản trị viên (sửa chi phí, xoá trận, quản lý thành viên)',
    'Remove from group': 'Xoá khỏi nhóm',
    'Delete member': 'Xoá thành viên',
    '{0} has played or paid in this group, so their name stays in the match history and past costs. Removing signs their account out of this group and marks them inactive. Tick Active again later to bring them back.':
      '{0} đã chơi hoặc trả tiền trong nhóm, nên tên vẫn giữ trong lịch sử trận và chi phí cũ. Xoá khỏi nhóm sẽ đưa tài khoản của họ ra khỏi nhóm và chuyển sang ngừng hoạt động. Muốn cho quay lại, tích lại Còn hoạt động.',
    '{0} has no matches or sessions yet, so they can be deleted completely (their account also loses access to this group).':
      '{0} chưa có trận hay buổi chơi nào nên có thể xoá hẳn (tài khoản của họ cũng mất quyền vào nhóm này).',
    '{0} has no matches or sessions yet, so they can be deleted completely.': '{0} chưa có trận hay buổi chơi nào nên có thể xoá hẳn.',
    'Enter a name': 'Nhập tên',
    'Another member already has this name': 'Đã có thành viên trùng tên',
    'Remove {0} from the group? Their account loses access now; their matches and payments stay in the history.':
      'Xoá {0} khỏi nhóm? Tài khoản của họ mất quyền vào nhóm ngay; các trận và khoản đã trả vẫn giữ trong lịch sử.',
    '{0} removed': 'Đã xoá {0} khỏi nhóm',
    'Delete {0} completely? This cannot be undone.': 'Xoá hẳn {0}? Không thể hoàn tác.',
    'Join {0} on Kitchen King: {1}': 'Vào nhóm {0} trên Kitchen King: {1}',
    'Invite link copied – paste it into your group chat': 'Đã sao chép link mời – dán vào nhóm chat',
    'Copy the invite link:': 'Sao chép link mời:',

    /* ---------- Join requests ---------- */
    'Join requests ({0})': 'Yêu cầu tham gia ({0})',
    'Only approve people you know. Approving links their account to that name, so their past matches and rating stay theirs.':
      'Chỉ duyệt người quen. Khi duyệt, tài khoản sẽ gắn với tên đó, nên các trận và điểm cũ vẫn là của họ.',
    'Unknown account': 'Tài khoản không rõ',
    'wants to join as <b>{0}</b> <span class="muted">(existing player)</span>': 'xin vào nhóm với tên <b>{0}</b> <span class="muted">(người chơi cũ)</span>',
    'wants to join as <b>{0}</b> <span class="muted">(new player)</span>': 'xin vào nhóm với tên <b>{0}</b> <span class="muted">(người mới)</span>',
    'Decline': 'Từ chối',
    'Approve': 'Duyệt',
    'Approved – they can open the group now': 'Đã duyệt – giờ họ đã vào được nhóm',
    'Decline the request from {0}?': 'Từ chối yêu cầu của {0}?',
    'Decline the request from this account?': 'Từ chối yêu cầu từ tài khoản này?',
    'Request declined': 'Đã từ chối yêu cầu',

    /* ---------- Settings ---------- */
    'Group name': 'Tên nhóm',
    'Data': 'Dữ liệu',
    'Data is stored in Supabase, shared by the whole group and updated live.': 'Dữ liệu lưu trên Supabase, dùng chung cho cả nhóm và cập nhật trực tiếp.',
    'Data is stored on this device only. Fill in config.js to share it with the group through Supabase.': 'Dữ liệu chỉ lưu trên thiết bị này. Điền config.js để dùng chung với nhóm qua Supabase.',
    'Download backup': 'Tải bản sao lưu',
    'Import backup': 'Nhập bản sao lưu',
    'Delete all data': 'Xoá toàn bộ dữ liệu',
    'Delete all members, sessions and matches on this device? This cannot be undone unless you have a backup file.':
      'Xoá toàn bộ thành viên, buổi chơi và trận đấu trên thiết bị này? Không thể hoàn tác nếu không có file sao lưu.',
    'Data deleted': 'Đã xoá dữ liệu',
    'Replace all data on this device with the backup file?': 'Thay toàn bộ dữ liệu trên thiết bị này bằng file sao lưu?',
    'Data imported': 'Đã nhập dữ liệu',
    'Could not save: storage is full or blocked': 'Không lưu được: bộ nhớ đầy hoặc bị chặn',
    'Could not save: {0}': 'Không lưu được: {0}',
    // How the rating works
    'How the rating works': 'Cách tính điểm',
    'The rules are fixed for the whole group and cannot be changed. Ratings are always recalculated from the first match in order, so editing or deleting an old match still gives the right result.':
      'Luật tính điểm cố định cho cả nhóm, không đổi được. Điểm luôn được tính lại lần lượt từ trận đầu tiên, nên sửa hay xoá trận cũ vẫn cho kết quả đúng.',
    '<b>Starting rating</b>: everyone starts at <b>{0}</b>.': '<b>Điểm khởi đầu</b>: ai cũng bắt đầu từ <b>{0}</b>.',
    '<b>Win: +{0}</b> · <b>Loss: −{1}</b> for every player on the team.': '<b>Thắng: +{0}</b> · <b>Thua: −{1}</b> cho mỗi người trong đội.',
    'Each player’s first <b>{0} matches</b> count <b>±{1}</b> so new players find their level faster.':
      '<b>{0} trận đầu</b> của mỗi người tính <b>±{1}</b> để người mới nhanh tìm đúng trình.',
    'The opponents’ rating and the score margin do not matter: 11–9 and 11–0 are worth the same.': 'Điểm của đối thủ và cách biệt tỉ số không ảnh hưởng: 11–9 hay 11–0 đều như nhau.',
    '<b>Equal ratings</b> are ranked by head-to-head: wins minus losses in matches where those players faced each other. Still equal = shared place.':
      '<b>Bằng điểm</b> thì xếp theo đối đầu: số trận thắng trừ số trận thua khi những người đó gặp nhau. Vẫn bằng thì đồng hạng.',
    'Players appear on the leaderboard after <b>{0} matches</b>.': 'Người chơi lên bảng xếp hạng sau <b>{0} trận</b>.',
    'Examples (players past their first {0} matches)': 'Ví dụ (người đã qua {0} trận đầu)',
    'Win 11–9': 'Thắng 11–9',
    'Win 11–0 against the top-rated team': 'Thắng 11–0 trước đội điểm cao nhất',
    'Lose 9–11': 'Thua 9–11',
    'So a rating is {0} + {1} × (wins − losses), plus a little extra movement in each player’s first {2} matches.':
      'Vậy điểm = {0} + {1} × (số trận thắng − số trận thua), cộng thêm chút dao động trong {2} trận đầu của mỗi người.',
    // Account
    'Account': 'Tài khoản',
    'In this group as <b>{0}</b> · {1}': 'Trong nhóm với tên <b>{0}</b> · {1}',
    'My icon &amp; profile': 'Biểu tượng &amp; hồ sơ',
    'Groups ({0})': 'Nhóm ({0})',
    'Sign out': 'Đăng xuất',
    'This device still has old data not yet in the group: {0} players, {1} sessions, {2} matches. Players with the same name are merged.':
      'Thiết bị này còn dữ liệu cũ chưa có trong nhóm: {0} người chơi, {1} buổi, {2} trận. Người chơi trùng tên sẽ được gộp.',
    'Upload to group': 'Tải lên nhóm',
    'Discard old data': 'Bỏ dữ liệu cũ',
    'Upload {0} players, {1} sessions and {2} matches to the group?': 'Tải {0} người chơi, {1} buổi và {2} trận lên nhóm?',
    'Uploading data…': 'Đang tải dữ liệu lên…',
    'Discard the old data on this device? The group’s data in Supabase is not affected.': 'Bỏ dữ liệu cũ trên thiết bị này? Dữ liệu của nhóm trên Supabase không bị ảnh hưởng.',

    /* ---------- Groups ---------- */
    'Your groups': 'Các nhóm',
    'Play with different crews? Each group has its own members, sessions, ratings and money. To join someone else’s group, open the invite link their admin sends you.':
      'Chơi với nhiều hội? Mỗi nhóm có thành viên, buổi chơi, điểm và tiền riêng. Muốn vào nhóm khác, mở link mời do admin nhóm đó gửi.',
    'Waiting for an admin to approve (as {0})': 'Chờ quản trị viên duyệt (tên {0})',
    'New group': 'Nhóm mới',
    'You’ll be the admin. Then copy the invite link (Settings) and send it to the players.': 'Người tạo nhóm là quản trị viên. Sau đó sao chép link mời (Cài đặt) và gửi cho mọi người.',
    'Your name in this group': 'Tên trong nhóm này',
    'Create group': 'Tạo nhóm',
    'Groups need the online version (Supabase in config.js)': 'Cần bản online (Supabase trong config.js) để dùng nhóm',
    'Enter a group name and your name': 'Nhập tên nhóm và tên của mình',
    'You already have a group called “{0}”. Create another one?': 'Đã có nhóm tên “{0}”. Vẫn tạo thêm?',

    /* ---------- Sign-in and joining ---------- */
    'Elo rankings · fair rotations · split court fees': 'Xếp hạng Elo · xoay lượt công bằng · chia tiền sân',
    'Shared group data, synced securely': 'Dữ liệu nhóm dùng chung, đồng bộ an toàn',
    'Sign-in email sent to <b>{0}</b>.': 'Đã gửi email đăng nhập tới <b>{0}</b>.',
    'Open the link in the email on this device. If the email has a code, enter it here (this also works when the app is installed on your home screen). No email? Check your spam folder.':
      'Mở link trong email trên thiết bị này. Nếu email có mã, nhập mã ở đây (cách này cũng dùng được khi app đã cài ra màn hình chính). Không thấy email? Kiểm tra thư mục spam.',
    'Code from the email (if any)': 'Mã trong email (nếu có)',
    'Confirm code': 'Xác nhận mã',
    'You’ve been invited to a group. Sign in to continue.': 'Có lời mời vào nhóm. Đăng nhập để tiếp tục.',
    'Continue with Google': 'Tiếp tục với Google',
    'or get a sign-in link by email': 'hoặc nhận link đăng nhập qua email',
    'Email me a sign-in link': 'Gửi link đăng nhập qua email',
    'Enter a valid email address': 'Nhập email hợp lệ',
    'Enter the code from the email': 'Nhập mã trong email',
    'The code is wrong or has expired: {0}': 'Mã sai hoặc đã hết hạn: {0}',
    'You’re not in a group yet. If you were invited, open the <b>invite link</b> your admin sent you.': 'Chưa ở trong nhóm nào. Nếu được mời, hãy mở <b>link mời</b> do admin gửi.',
    'Or create a new group (you’ll be the admin)': 'Hoặc tạo nhóm mới (người tạo là quản trị viên)',
    'Your name in the group': 'Tên trong nhóm',
    'Join <b>{0}</b>': 'Tham gia <b>{0}</b>',
    'Pick your name or add a new one. A group admin approves your request before you can see the group.': 'Chọn tên của mình hoặc thêm tên mới. Quản trị viên duyệt yêu cầu xong mới xem được nhóm.',
    'Which one is you?': 'Tên nào là của mình?',
    'No unclaimed names left.': 'Không còn tên nào trống.',
    'My name isn’t listed': 'Không thấy tên mình',
    'Your name': 'Tên của mình',
    'Ask to join': 'Xin vào nhóm',
    'Enter your name': 'Nhập tên của mình',
    'Are you {0}? The admin will be asked to approve.': 'Xác nhận là {0}? Yêu cầu sẽ được gửi cho quản trị viên duyệt.',
    '<b>Request sent.</b> A group admin needs to approve it. This page checks again by itself, or tap the button below.':
      '<b>Đã gửi yêu cầu.</b> Cần quản trị viên nhóm duyệt. Trang này tự kiểm tra lại, hoặc bấm nút bên dưới.',
    'as {0} · waiting for an admin': 'tên {0} · chờ quản trị viên',
    'Cancel this join request?': 'Huỷ yêu cầu tham gia này?',

    /* ---------- Errors from store.js and the database (shown through toast) ---------- */
    'Could not load the Supabase library – check your connection and reopen the app.': 'Không tải được thư viện Supabase – kiểm tra mạng rồi mở lại app.',
    'This invite link is wrong or has changed. Ask your group admin for a new one.': 'Link mời sai hoặc đã đổi. Nhờ quản trị viên nhóm gửi link mới.',
    'This invite link is wrong or has changed': 'Link mời sai hoặc đã đổi',
    'You do not have permission to change this': 'Không có quyền sửa mục này',
    'You do not have permission to delete this': 'Không có quyền xoá mục này',
    'This request no longer exists': 'Yêu cầu này không còn nữa',
    'This file is not a valid backup': 'File này không phải bản sao lưu hợp lệ',
    'This session is closed and cannot be deleted': 'Buổi này đã chốt, không xoá được',
    'Only an admin can reopen a closed session': 'Chỉ quản trị viên được mở lại buổi đã chốt',
    'Only an admin or the court booker can close a session': 'Chỉ quản trị viên hoặc người đặt sân được chốt buổi',
    'Not signed in': 'Chưa đăng nhập',
    'Someone has already claimed this name': 'Tên này đã có người nhận',
    'This name is already in the group – pick it from the list instead': 'Tên này đã có trong nhóm – hãy chọn trong danh sách',
    'Only an admin can approve requests': 'Chỉ quản trị viên được duyệt yêu cầu',
    'This session no longer exists': 'Buổi này không còn nữa',
    'This session is closed – an admin must reopen it first': 'Buổi này đã chốt – quản trị viên phải mở lại trước',
    'Only an admin can delete a session that has players or matches': 'Chỉ quản trị viên được xoá buổi đã có người chơi hoặc trận đấu',
    'Failed to fetch': 'Không kết nối được – kiểm tra mạng',
  };

  // Messages that carry a value (from the database), translated by pattern in tr().
  const PATTERNS = [
    [/^A member called (.+) already exists – decline and ask them to pick that name$/, 'Đã có thành viên tên {0} – hãy từ chối và nhờ họ chọn tên đó'],
  ];

  const missing = new Set();
  let current = null;

  function saved() {
    try { return root.localStorage ? root.localStorage.getItem('kk-lang') : null; } catch (e) { return null; }
  }
  function detect() {
    const s = saved();
    if (s === 'en' || s === 'vi') return s;
    const nav = root.navigator ? String(root.navigator.language || (root.navigator.languages || [])[0] || '') : '';
    return /^vi/i.test(nav) ? 'vi' : 'en';
  }
  function setDocLang(l) {
    if (root.document && root.document.documentElement) root.document.documentElement.lang = l;
  }

  const has = (k) => Object.prototype.hasOwnProperty.call(VI, k);
  const fill = (s, vals) => s.replace(/\{(\d+)\}/g, (m, i) => (+i < vals.length ? String(vals[+i]) : m));

  function t(key, ...vals) {
    let s = key;
    if (I18N.lang === 'vi') {
      if (has(key)) s = VI[key];
      else missing.add(key);
    }
    return fill(s, vals);
  }

  // Tagged template: L`${n} players · ${m} matches` -> t('{0} players · {1} matches', n, m).
  function L(strings, ...vals) {
    let key = strings[0];
    for (let i = 0; i < vals.length; i++) key += `{${i}}` + strings[i + 1];
    return t(key, ...vals);
  }

  // For messages that may or may not be known texts (toasts, errors from the server):
  // translate an exact key or a known pattern, otherwise return the message unchanged.
  function tr(msg) {
    msg = String(msg == null ? '' : msg);
    if (I18N.lang !== 'vi') return msg;
    if (has(msg)) return VI[msg];
    for (const [re, vi] of PATTERNS) {
      const m = msg.match(re);
      if (m) return fill(vi, m.slice(1));
    }
    return msg;
  }

  const I18N = {
    get lang() { if (!current) current = detect(); return current; },
    setLang(l) {
      current = l === 'vi' ? 'vi' : 'en';
      try { if (root.localStorage) root.localStorage.setItem('kk-lang', current); } catch (e) { /* private mode */ }
      setDocLang(current);
    },
    t, L, tr, VI, missing,
  };

  setDocLang(I18N.lang);
  root.I18N = I18N;
  if (typeof module !== 'undefined' && module.exports) module.exports = I18N;
})(typeof globalThis !== 'undefined' ? globalThis : this);
