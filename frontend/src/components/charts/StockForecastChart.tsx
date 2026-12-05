"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  CandlestickSeries,
  ColorType,
  createChart,
  HistogramSeries,
  LineSeries,
  LineStyle,
  type IChartApi,
  type Time,
} from "lightweight-charts";
import { Layers } from "lucide-react";
import { formatCurrency, inferCurrencyFromTicker } from "@/lib/formatters";
import type {
  CurrencyPreference,
  ForecastConePoint,
  OhlcvCandle,
} from "@/types/api";

interface StockForecastChartProps {
  ticker: string;
  currency?: CurrencyPreference | string;
  ohlcv: OhlcvCandle[];
  forecastCone: ForecastConePoint[];
  entryPrice: number;
  targetPrice: number;
  stopLossPrice: number;
}

function computeSmaSeries(candles: OhlcvCandle[], period: number) {
  const out: { time: Time; value: number }[] = [];
  let rollingSum = 0;
  for (let i = 0; i < candles.length; i++) {
    rollingSum += candles[i].close;
    if (i >= period) {
      rollingSum -= candles[i - period].close;
    }
    if (i >= period - 1) {
      out.push({
        time: candles[i].time as Time,
        value: Number((rollingSum / period).toFixed(4)),
      });
    }
  }
  return out;
}

function computeBollingerSeries(
  candles: OhlcvCandle[],
  period = 20,
  numStd = 2
) {
  const upper: { time: Time; value: number }[] = [];
  const lower: { time: Time; value: number }[] = [];
  for (let i = period - 1; i < candles.length; i++) {
    const slice = candles.slice(i - period + 1, i + 1);
    const mean = slice.reduce((acc, c) => acc + c.close, 0) / period;
    const variance =
      slice.reduce((acc, c) => acc + (c.close - mean) ** 2, 0) / period;
    const std = Math.sqrt(variance);
    const time = candles[i].time as Time;
    upper.push({ time, value: Number((mean + numStd * std).toFixed(4)) });
    lower.push({ time, value: Number((mean - numStd * std).toFixed(4)) });
  }
  return { upper, lower };
}

export function StockForecastChart({
  ticker,
  currency,
  ohlcv,
  forecastCone,
  entryPrice,
  targetPrice,
  stopLossPrice,
}: StockForecastChartProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<IChartApi | null>(null);

  const [showSma20, setShowSma20] = useState(true);
  const [showSma50, setShowSma50] = useState(false);
  const [showBollinger, setShowBollinger] = useState(false);

  const resolvedCurrency = inferCurrencyFromTicker(ticker, currency ?? "INR");

  const sma20 = useMemo(() => computeSmaSeries(ohlcv, 20), [ohlcv]);
  const sma50 = useMemo(() => computeSmaSeries(ohlcv, 50), [ohlcv]);
  const bollinger = useMemo(() => computeBollingerSeries(ohlcv, 20, 2), [ohlcv]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || ohlcv.length === 0) return;

    const chart = createChart(container, {
      width: container.clientWidth,
      height: 420,
      layout: {
        background: { type: ColorType.Solid, color: "#111827" },
        textColor: "#9CA3AF",
        fontFamily: "JetBrains Mono, ui-monospace, monospace",
        fontSize: 12,
      },
      grid: {
        vertLines: { color: "#1F2937" },
        horzLines: { color: "#1F2937" },
      },
      crosshair: {
        vertLine: { color: "#374151", labelBackgroundColor: "#161F30" },
        horzLine: { color: "#374151", labelBackgroundColor: "#161F30" },
      },
      rightPriceScale: {
        borderColor: "#1F2937",
      },
      timeScale: {
        borderColor: "#1F2937",
        timeVisible: false,
      },
      localization: {
        priceFormatter: (price: number) =>
          formatCurrency(price, resolvedCurrency, 2),
      },
    });
    chartRef.current = chart;

    // 1. Historical Candlesticks
    const candleSeries = chart.addSeries(CandlestickSeries, {
      upColor: "#10B981",
      downColor: "#EF4444",
      borderUpColor: "#10B981",
      borderDownColor: "#EF4444",
      wickUpColor: "#10B981",
      wickDownColor: "#EF4444",
    });

    candleSeries.setData(
      ohlcv.map((c) => ({
        time: c.time as Time,
        open: c.open,
        high: c.high,
        low: c.low,
        close: c.close,
      }))
    );

    // 2. Entry / Target / Stop-Loss Horizontal Price Lines
    candleSeries.createPriceLine({
      price: entryPrice,
      color: "#06B6D4",
      lineWidth: 1,
      lineStyle: LineStyle.Dashed,
      axisLabelVisible: true,
      title: "ENTRY",
    });
    candleSeries.createPriceLine({
      price: targetPrice,
      color: "#10B981",
      lineWidth: 1,
      lineStyle: LineStyle.Dashed,
      axisLabelVisible: true,
      title: "TARGET",
    });
    candleSeries.createPriceLine({
      price: stopLossPrice,
      color: "#EF4444",
      lineWidth: 1,
      lineStyle: LineStyle.Dashed,
      axisLabelVisible: true,
      title: "STOP",
    });

    // 3. Volume Histogram
    const volumeSeries = chart.addSeries(HistogramSeries, {
      priceFormat: { type: "volume" },
      priceScaleId: "",
    });
    volumeSeries.priceScale().applyOptions({
      scaleMargins: { top: 0.82, bottom: 0 },
    });
    volumeSeries.setData(
      ohlcv.map((c) => ({
        time: c.time as Time,
        value: c.volume,
        color:
          c.close >= c.open
            ? "rgba(16, 185, 129, 0.28)"
            : "rgba(239, 68, 68, 0.28)",
      }))
    );

    // 4. Optional Overlays
    if (showSma20 && sma20.length > 0) {
      const s20 = chart.addSeries(LineSeries, {
        color: "#06B6D4",
        lineWidth: 1,
        title: "SMA 20",
      });
      s20.setData(sma20);
    }

    if (showSma50 && sma50.length > 0) {
      const s50 = chart.addSeries(LineSeries, {
        color: "#F59E0B",
        lineWidth: 1,
        title: "SMA 50",
      });
      s50.setData(sma50);
    }

    if (showBollinger && bollinger.upper.length > 0) {
      const bbUpper = chart.addSeries(LineSeries, {
        color: "rgba(156, 163, 175, 0.55)",
        lineWidth: 1,
        lineStyle: LineStyle.Dotted,
        title: "BB Upper",
      });
      const bbLower = chart.addSeries(LineSeries, {
        color: "rgba(156, 163, 175, 0.55)",
        lineWidth: 1,
        lineStyle: LineStyle.Dotted,
        title: "BB Lower",
      });
      bbUpper.setData(bollinger.upper);
      bbLower.setData(bollinger.lower);
    }

    // 5. 7-Day Monte Carlo + ARIMA Forecast Cone
    if (forecastCone.length > 0) {
      const lastCandle = ohlcv[ohlcv.length - 1];
      const anchorPoint = {
        time: lastCandle.time as Time,
        value: lastCandle.close,
      };

      const upperLine = chart.addSeries(LineSeries, {
        color: "rgba(6, 182, 212, 0.65)",
        lineWidth: 1,
        lineStyle: LineStyle.Dashed,
        title: "95% Upper",
      });
      const medianLine = chart.addSeries(LineSeries, {
        color: "#06B6D4",
        lineWidth: 2,
        title: "MC Median",
      });
      const lowerLine = chart.addSeries(LineSeries, {
        color: "rgba(239, 68, 68, 0.65)",
        lineWidth: 1,
        lineStyle: LineStyle.Dashed,
        title: "95% Lower",
      });

      upperLine.setData([
        anchorPoint,
        ...forecastCone.map((pt) => ({
          time: pt.date as Time,
          value: pt.upper_95 ?? pt.p90,
        })),
      ]);
      medianLine.setData([
        anchorPoint,
        ...forecastCone.map((pt) => ({
          time: pt.date as Time,
          value: pt.median ?? pt.p50,
        })),
      ]);
      lowerLine.setData([
        anchorPoint,
        ...forecastCone.map((pt) => ({
          time: pt.date as Time,
          value: pt.lower_95 ?? pt.p10,
        })),
      ]);

      const arimaPoints = forecastCone.filter(
        (pt) => pt.arimaForecast !== undefined && pt.arimaForecast !== null
      );
      if (arimaPoints.length > 0) {
        const arimaLine = chart.addSeries(LineSeries, {
          color: "#F59E0B",
          lineWidth: 1,
          lineStyle: LineStyle.SparseDotted,
          title: "ARIMA",
        });
        arimaLine.setData([
          anchorPoint,
          ...arimaPoints.map((pt) => ({
            time: pt.date as Time,
            value: Number(pt.arimaForecast),
          })),
        ]);
      }
    }

    // Default visible window: last ~120 sessions + 7 forecast days
    const totalBars = ohlcv.length;
    if (totalBars > 120) {
      chart.timeScale().setVisibleLogicalRange({
        from: totalBars - 120,
        to: totalBars + forecastCone.length + 2,
      });
    } else {
      chart.timeScale().fitContent();
    }

    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.contentRect.width > 0) {
          chart.applyOptions({ width: Math.floor(entry.contentRect.width) });
        }
      }
    });
    observer.observe(container);

    return () => {
      observer.disconnect();
      chart.remove();
      chartRef.current = null;
    };
  }, [
    ohlcv,
    forecastCone,
    entryPrice,
    targetPrice,
    stopLossPrice,
    showSma20,
    showSma50,
    showBollinger,
    sma20,
    sma50,
    bollinger,
    resolvedCurrency,
  ]);

  return (
    <section className="rounded-[12px] border border-[#1F2937] bg-[#111827] p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-[#06B6D4]" />
          <h2 className="text-[15px] font-semibold leading-[22px] tracking-[-0.1px] text-[#F9FAFB]">
            OHLCV &amp; 7-Day Stochastic Forecast Cone
          </h2>
        </div>

        {/* Indicator Toggles */}
        <div className="flex flex-wrap items-center gap-2">
          {[
            {
              label: "SMA 20",
              active: showSma20,
              onClick: () => setShowSma20((v) => !v),
              accent: "border-[#06B6D4] bg-[#083344] text-[#67E8F9]",
            },
            {
              label: "SMA 50",
              active: showSma50,
              onClick: () => setShowSma50((v) => !v),
              accent: "border-[#F59E0B] bg-[#451A03] text-[#FCD34D]",
            },
            {
              label: "Bollinger (20,2)",
              active: showBollinger,
              onClick: () => setShowBollinger((v) => !v),
              accent: "border-[#374151] bg-[#161F30] text-[#F9FAFB]",
            },
          ].map((btn) => (
            <button
              key={btn.label}
              type="button"
              onClick={btn.onClick}
              className={`institutional-transition rounded-full border px-3 py-1 text-[12px] font-medium ${
                btn.active
                  ? btn.accent
                  : "border-[#1F2937] bg-[#161F30] text-[#9CA3AF] hover:border-[#374151] hover:text-[#E5E7EB]"
              }`}
            >
              {btn.label}
            </button>
          ))}
        </div>
      </div>

      <div
        ref={containerRef}
        className="w-full overflow-hidden rounded-[8px] border border-[#1F2937] bg-[#111827]"
      />

      {/* Legend Bar */}
      <div className="mt-3 flex flex-wrap items-center gap-4 text-[12px] text-[#9CA3AF]">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-[#06B6D4]" />
          Entry &amp; MC Median
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-[#10B981]" />
          Target (Take-Profit)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-[#EF4444]" />
          Stop-Loss &amp; 95% Lower
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-[#F59E0B]" />
          ARIMA 7-Day Path
        </span>
      </div>
    </section>
  );
}
