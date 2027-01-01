import { describe, it, expect } from 'vitest';
import {
  CANONICAL_PALACES,
  solarToLunar,
  lunarToSolar,
  getLunarYearMonths,
  getLunarMonthMaxDays,
  previewCalendarConversion,
  detectHistoricalDstHint,
  calculateTrueSolarTime,
  shiftProfileShichen,
  getStemMutagens,
  CustomMutagensStore,
  generateChart,
  resolveHoroscope,
  encodeShareParams,
  decodeShareParams,
} from '../js/astro-engine.js';

describe('星曜策 astro-engine 黃金命例回歸測試', () => {
  it('1. 國曆與農曆雙向互轉與 30 天大月檢查', () => {
    const sampleSolar = '1990-05-15';
    const lunar = solarToLunar(sampleSolar, 5);
    expect(lunar.lunarYear).toBe(1990);
    expect(lunar.lunarMonth).toBeGreaterThanOrEqual(1);
    expect(lunar.lunarMonth).toBeLessThanOrEqual(12);

    const back = lunarToSolar({
      lunarYear: lunar.lunarYear,
      lunarMonth: lunar.lunarMonth,
      lunarDay: lunar.lunarDay,
      isLeap: lunar.isLeap,
    });
    expect(back.solarDateStr).toBe(sampleSolar);

    // 2023 lunar year contains leap 2nd month
    const months2023 = getLunarYearMonths(2023);
    expect(months2023.some((m) => m.isLeap && m.month === 2)).toBe(true);

    // Verify lunar month max days is strictly 29 or 30
    const maxDays = getLunarMonthMaxDays(2023, 2, false);
    expect([29, 30]).toContain(maxDays);
    const leapMaxDays = getLunarMonthMaxDays(2023, 2, true);
    expect([29, 30]).toContain(leapMaxDays);
  });

  it('2. 早子時 vs. 晚子時換日與定盤前後一時辰跨日切換', () => {
    const early = previewCalendarConversion({
      calendarType: 'solar',
      dateStr: '1990-05-15',
      timeIndex: 0,
    });
    const late = previewCalendarConversion({
      calendarType: 'solar',
      dateStr: '1990-05-15',
      timeIndex: 12,
    });
    expect(early.isLateRatRollover).toBe(false);
    expect(late.isLateRatRollover).toBe(true);
    expect(late.lunarLabel).not.toBe(early.lunarLabel);
    expect(late.traditionalLunarStr).not.toBe(early.traditionalLunarStr);

    // Forward from 亥時(11) -> 晚子時(12) -> next day 早子時(0)
    const p11 = { calendarType: 'solar', dateStr: '1990-05-15', timeIndex: 11, gender: '男', useTrueSolarTime: false };
    const p12 = shiftProfileShichen(p11, 1);
    expect(p12.dateStr).toBe('1990-05-15');
    expect(p12.timeIndex).toBe(12);

    const pNext0 = shiftProfileShichen(p12, 1);
    expect(pNext0.dateStr).toBe('1990-05-16');
    expect(pNext0.timeIndex).toBe(0);

    // Backward from 早子時(0) -> prev day 晚子時(12)
    const pBack12 = shiftProfileShichen(pNext0, -1);
    expect(pBack12.dateStr).toBe('1990-05-15');
    expect(pBack12.timeIndex).toBe(12);
  });

  it('3. 閏月分界規則（前半隨本月 / 後半隨下月 fixLeap）', () => {
    const firstHalfFixed = generateChart({
      calendarType: 'lunar',
      dateStr: '2023-02-10',
      isLeapMonth: true,
      fixLeap: true,
      timeIndex: 5,
      gender: '女',
    });
    const firstHalfRaw = generateChart({
      calendarType: 'lunar',
      dateStr: '2023-02-10',
      isLeapMonth: true,
      fixLeap: false,
      timeIndex: 5,
      gender: '女',
    });
    expect(firstHalfFixed.palaces[firstHalfFixed.meta.lifePalaceIndex].earthlyBranch)
      .toBe(firstHalfRaw.palaces[firstHalfRaw.meta.lifePalaceIndex].earthlyBranch);

    const secondHalfFixed = generateChart({
      calendarType: 'lunar',
      dateStr: '2023-02-20',
      isLeapMonth: true,
      fixLeap: true,
      timeIndex: 5,
      gender: '女',
    });
    const secondHalfRaw = generateChart({
      calendarType: 'lunar',
      dateStr: '2023-02-20',
      isLeapMonth: true,
      fixLeap: false,
      timeIndex: 5,
      gender: '女',
    });
    expect(secondHalfFixed.palaces[secondHalfFixed.meta.lifePalaceIndex].earthlyBranch)
      .not.toBe(secondHalfRaw.palaces[secondHalfRaw.meta.lifePalaceIndex].earthlyBranch);
  });

  it('4. 實測命例 2：1979-07-15 台北夏令時間 (-60 分鐘) 與真太陽時跨日', () => {
    const hint = detectHistoricalDstHint('1979-07-15', 'taipei');
    expect(hint).toContain('1979');
    expect(hint).toContain('夏令時間');

    const noDst = calculateTrueSolarTime({
      solarDateStr: '1979-07-15',
      clockTime: '13:30',
      longitude: 121.56,
      utcOffset: 8,
      isDst: false,
    });
    const withDst = calculateTrueSolarTime({
      solarDateStr: '1979-07-15',
      clockTime: '13:30',
      longitude: 121.56,
      utcOffset: 8,
      isDst: true,
    });
    expect(noDst.hourLabel).toBe('未時');
    expect(withDst.dstOffsetMinutes).toBe(-60);
    expect(withDst.hourLabel).toBe('午時');

    // Cross-midnight TST rollover forward
    const midnightFwd = calculateTrueSolarTime({
      solarDateStr: '1990-05-15',
      clockTime: '23:55',
      longitude: 121.56,
      utcOffset: 8,
      isDst: false,
    });
    expect(midnightFwd.dayShift).toBe(1);
    expect(midnightFwd.adjustedDateStr).toBe('1990-05-16');
    expect(midnightFwd.adjustedTimeIndex).toBe(0);

    // Cross-midnight TST rollover backward via DST + west longitude
    const midnightBack = calculateTrueSolarTime({
      solarDateStr: '1979-07-15',
      clockTime: '00:20',
      longitude: 114.17,
      utcOffset: 8,
      isDst: true,
    });
    expect(midnightBack.dayShift).toBe(-1);
    expect(midnightBack.adjustedDateStr).toBe('1979-07-14');
  });

  it('5. 實測命例 3：2024-02-05 立春前後 yearDivide 與 ageDivide 分界', () => {
    const chartNormal = generateChart({
      calendarType: 'solar',
      dateStr: '2024-02-05',
      timeIndex: 5,
      gender: '男',
      yearDivide: 'normal',
    });
    const chartExact = generateChart({
      calendarType: 'solar',
      dateStr: '2024-02-05',
      timeIndex: 5,
      gender: '男',
      yearDivide: 'exact',
    });
    expect(chartNormal.meta.fourPillars[0]).toBe('癸卯');
    expect(chartExact.meta.fourPillars[0]).toBe('甲辰');
    expect(chartNormal.natalMutagens.map((m) => m.starName))
      .not.toEqual(chartExact.natalMutagens.map((m) => m.starName));

    // Verify ageDivide normal (nominal age) vs birthday (actual age) via iztro horoscope().age
    const chartNom = generateChart({
      calendarType: 'solar',
      dateStr: '2024-02-05',
      timeIndex: 5,
      gender: '男',
      ageDivide: 'normal',
    });
    const nomAge = chartNom._rawAstrolabe.horoscope('2026-06-15', 5).age.nominalAge;
    expect(chartNom.meta.divideRules.ageDivide).toBe('normal');

    const chartReal = generateChart({
      calendarType: 'solar',
      dateStr: '2024-02-05',
      timeIndex: 5,
      gender: '男',
      ageDivide: 'birthday',
    });
    const realAge = chartReal._rawAstrolabe.horoscope('2026-06-15', 5).age.nominalAge;
    expect(chartReal.meta.divideRules.ageDivide).toBe('birthday');
    expect(nomAge).toBe(4);
    expect(realAge).toBe(3);
  });

  it('6. 三合 / 中州 / 北派與自訂十干四化表', () => {
    const defGeng = getStemMutagens('庚', 'default');
    const zzGeng = getStemMutagens('庚', 'zhongzhou');
    const bpGeng = getStemMutagens('庚', 'beipai');
    expect(defGeng).toEqual(['太陽', '武曲', '太陰', '天同']);
    expect(zzGeng).toEqual(['太陽', '武曲', '天同', '太陰']);
    expect(bpGeng).toEqual(['太陽', '武曲', '天同', '太陰']);

    const defRen = getStemMutagens('壬', 'default');
    const zzRen = getStemMutagens('壬', 'zhongzhou');
    expect(defRen[2]).toBe('左輔');
    expect(zzRen[2]).toBe('天府');

    // Custom mutagen override changes natal mutagen placement cleanly
    const customTable = {
      '庚': ['太陽', '武曲', '天同', '太陰'],
    };
    const chartDefault = generateChart({
      calendarType: 'solar',
      dateStr: '1990-05-15',
      timeIndex: 5,
      gender: '男',
      sect: 'default',
    });
    const chartCustom = generateChart({
      calendarType: 'solar',
      dateStr: '1990-05-15',
      timeIndex: 5,
      gender: '男',
      sect: 'custom',
      customMutagens: customTable,
    });
    expect(chartDefault.natalMutagens.find((m) => m.type === '科')?.starName).toBe('太陰');
    expect(chartCustom.natalMutagens.find((m) => m.type === '科')?.starName).toBe('天同');

    // Reject duplicate stars in a single stem row
    const invalidRes = CustomMutagensStore.save({ '庚': ['太陽', '太陽', '太陰', '天同'] });
    expect(invalidRes['庚']).toBeUndefined();
  });

  it('7. 實測命例 1（1990-05-15 巳時男）：十二宮結構、離心與發射宮向心自化', () => {
    const chart = generateChart({
      calendarType: 'solar',
      dateStr: '1990-05-15',
      timeIndex: 5,
      gender: '男',
    });
    expect(chart.palaces).toHaveLength(12);
    CANONICAL_PALACES.forEach((name) => {
      expect(chart.palaceByName[name]).toBeDefined();
    });

    let outwardCount = 0;
    let centripetalCount = 0;
    chart.palaces.forEach((p) => {
      // Every palace has 4 flying mutagens (祿權科忌)
      expect(p.flyingMutagens).toHaveLength(4);
      expect(p.flyingMutagens.map((f) => f.type)).toEqual(['祿', '權', '科', '忌']);

      // Outward self-mutagens (↑) belong to the emitting palace itself
      p.outwardSelfMutagens.forEach((m) => {
        outwardCount++;
        expect(m.fromStem).toBe(p.heavenlyStem);
        const matchingFly = p.flyingMutagens.find((f) => f.type === m.type && f.starName === m.starName);
        expect(matchingFly).toBeDefined();
        expect(matchingFly.isSelfMutagen).toBe(true);
      });

      // Centripetal mutagens (↓) are recorded on the EMITTING palace pointing to opposite palace
      p.centripetalMutagens.forEach((m) => {
        centripetalCount++;
        expect(m.fromPalaceIndex).toBe(p.index);
        expect(m.targetPalaceIndex).toBe(p.oppositeIndex);
        const matchingFly = p.flyingMutagens.find((f) => f.type === m.type && f.starName === m.starName);
        expect(matchingFly).toBeDefined();
        expect(matchingFly.targetPalaceIndex).toBe(p.oppositeIndex);
      });
    });

    expect(outwardCount + centripetalCount).toBeGreaterThan(0);
  });

  it('8. URL #hash 去識別化分享編解碼與舊版 ?search 相容', () => {
    const profile = {
      name: '王小明',
      nickname: '王小明',
      calendarType: 'solar',
      dateStr: '1979-07-15',
      timeIndex: 6,
      gender: '女',
      isLeapMonth: false,
      fixLeap: true,
      sect: 'zhongzhou',
      useTrueSolarTime: true,
      clockTime: '13:30',
      cityId: 'taipei',
      longitude: 121.56,
      utcOffset: 8,
      isDst: true,
      yearDivide: 'exact',
      horoscopeDivide: 'exact',
      ageDivide: 'birthday',
    };
    const viewState = {
      selectedYear: 2027,
      selectedMonthIndex: 4,
      selectedDailyDate: '2027-06-15',
      selectedPalaceIndex: 8,
    };

    const qs = encodeShareParams(profile, viewState);
    expect(qs).not.toContain(encodeURIComponent('王小明'));
    expect(qs).toContain('yr=2027');
    expect(qs).toContain('mo=4');
    expect(qs).toContain('p=8');
    expect(qs).toContain('dst=1');
    expect(qs).toContain('yd=exact');

    const decodedHash = decodeShareParams(`#${qs}`, '');
    expect(decodedHash.name).toBe('分享命盤');
    expect(decodedHash.dateStr).toBe('1979-07-15');
    expect(decodedHash.gender).toBe('女');
    expect(decodedHash.sect).toBe('zhongzhou');
    expect(decodedHash.isDst).toBe(true);
    expect(decodedHash.yearDivide).toBe('exact');
    expect(decodedHash.horoscopeDivide).toBe('exact');
    expect(decodedHash.ageDivide).toBe('birthday');
    expect(decodedHash.viewState).toEqual({
      selectedYear: 2027,
      selectedMonthIndex: 4,
      selectedDailyDate: '2027-06-15',
      selectedPalaceIndex: 8,
    });

    // Legacy ?query fallback still works
    const decodedLegacy = decodeShareParams('', `?${qs}`);
    expect(decodedLegacy.dateStr).toBe('1979-07-15');
    expect(decodedLegacy.viewState.selectedPalaceIndex).toBe(8);
  });
});
