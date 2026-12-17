"use client";

import { useState } from "react";
import {
  CheckCircle2,
  ExternalLink,
  Loader2,
  ShieldAlert,
  Train,
  XCircle,
} from "lucide-react";
import { agentsApi } from "@/services/api";

export default function TrainBookingPanel({ task, onTaskUpdated }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [passenger, setPassenger] = useState({
    full_name: "",
    age: "28",
    gender: "M",
    berth_preference: "Lower",
  });

  if (!task) return null;

  const state = task.state || {};
  const searchResult = state.search_result;
  const trains = searchResult?.trains || [];
  const selectedTrain = state.selected_train;
  const summary = state.booking_summary;
  const verification = state.verification_result;

  const handleSelectTrain = async (train, clsObj) => {
    setBusy(true);
    setError("");
    try {
      const res = await agentsApi.selectTrain(task.id, {
        train_number: train.train_number,
        train_name: train.train_name,
        travel_class: clsObj.class_code || clsObj,
        departure_time: train.departure_time,
        arrival_time: train.arrival_time,
        duration: train.duration,
        fare_per_passenger: clsObj.fare ?? train.fare,
        availability_status: clsObj.availability ?? train.availability,
      });
      onTaskUpdated(res.task);
    } catch (err) {
      setError(err.message || "Could not select train.");
    } finally {
      setBusy(false);
    }
  };

  const handlePassengersSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await agentsApi.submitPassengers(task.id, {
        passengers: [
          {
            full_name: passenger.full_name.trim(),
            age: parseInt(passenger.age, 10),
            gender: passenger.gender,
            berth_preference: passenger.berth_preference,
          },
        ],
      });
      onTaskUpdated(res.task);
    } catch (err) {
      setError(err.message || "Invalid passenger details.");
    } finally {
      setBusy(false);
    }
  };

  const handleConfirm = async () => {
    setBusy(true);
    setError("");
    try {
      const res = await agentsApi.confirmBooking(task.id, {
        confirm_booking: true,
        authorize_payment: true,
      });
      onTaskUpdated(res.task);
    } catch (err) {
      setError(err.message || "Booking confirmation failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleCancel = async () => {
    setBusy(true);
    try {
      const res = await agentsApi.cancelTask(task.id);
      onTaskUpdated(res.task);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto mb-4 max-w-4xl rounded-2xl border border-sky-500/30 bg-buddy-card p-4 text-xs shadow-lg">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-buddy-border pb-3">
        <div className="flex items-center gap-2">
          <Train className="h-4 w-4 text-sky-400" />
          <span className="font-semibold text-white">Train Booking Agent</span>
          <span className="rounded-full bg-sky-500/15 px-2.5 py-0.5 text-[10px] uppercase text-sky-300">
            {task.task_status.replaceAll("_", " ")}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-slate-400">{task.current_step}</span>
          {task.task_status !== "completed" && task.task_status !== "cancelled" && (
            <button
              type="button"
              disabled={busy}
              onClick={handleCancel}
              className="rounded-lg border border-rose-500/30 px-2.5 py-1 text-[11px] text-rose-300 hover:bg-rose-500/10"
            >
              Cancel Task
            </button>
          )}
        </div>
      </div>

      {/* Journey Summary Chips */}
      <div className="mt-3 flex flex-wrap gap-2 text-[11px] text-slate-300">
        {state.origin && <span className="rounded-lg bg-buddy-bg px-2.5 py-1">From: {state.origin}</span>}
        {state.destination && <span className="rounded-lg bg-buddy-bg px-2.5 py-1">To: {state.destination}</span>}
        {state.travel_date && <span className="rounded-lg bg-buddy-bg px-2.5 py-1">Date: {state.travel_date}</span>}
        {state.passenger_count && (
          <span className="rounded-lg bg-buddy-bg px-2.5 py-1">Passengers: {state.passenger_count}</span>
        )}
        {state.preferred_time && (
          <span className="rounded-lg bg-buddy-bg px-2.5 py-1">Time: {state.preferred_time}</span>
        )}
      </div>

      {error && (
        <div className="mt-3 flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-2.5 text-rose-300">
          <XCircle className="h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      {/* Unconfigured Official Portal Handoff */}
      {searchResult && searchResult.live_provider_connected === false && (
        <div className="mt-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-amber-100">
          <p>{searchResult.message}</p>
          <a
            href={searchResult.official_booking_url}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 font-semibold text-slate-950 hover:bg-amber-400"
          >
            Open Official IRCTC Portal
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      )}

      {/* Live Train Comparison */}
      {trains.length > 0 && !selectedTrain && (
        <div className="mt-4 space-y-2">
          <div className="font-semibold text-slate-200">Available Trains</div>
          {trains.map((t) => (
            <div
              key={t.train_number}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-buddy-border bg-buddy-bg p-3"
            >
              <div>
                <div className="font-semibold text-white">
                  {t.train_number} • {t.train_name}
                </div>
                <div className="text-[11px] text-slate-400">
                  {t.departure_time} → {t.arrival_time} ({t.duration})
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {(t.classes || []).map((c) => (
                  <button
                    key={c.class_code}
                    type="button"
                    disabled={busy}
                    onClick={() => handleSelectTrain(t, c)}
                    className="rounded-lg border border-sky-500/40 bg-sky-500/10 px-2.5 py-1.5 text-left hover:bg-sky-500/20"
                  >
                    <div className="font-semibold text-sky-300">
                      {c.class_code} • ₹{c.fare}
                    </div>
                    <div className="text-[10px] text-slate-300">{c.availability}</div>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Passenger Details Form */}
      {selectedTrain && !summary && (
        <form onSubmit={handlePassengersSubmit} className="mt-4 space-y-3 rounded-xl border border-buddy-border bg-buddy-bg p-3">
          <div className="font-semibold text-white">
            Passenger Details for {selectedTrain.train_number} ({selectedTrain.travel_class})
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
            <input
              type="text"
              required
              placeholder="Full Name"
              value={passenger.full_name}
              onChange={(e) => setPassenger({ ...passenger, full_name: e.target.value })}
              className="rounded-lg border border-buddy-border bg-buddy-card px-2.5 py-1.5 text-white"
            />
            <input
              type="number"
              required
              min="1"
              max="120"
              placeholder="Age"
              value={passenger.age}
              onChange={(e) => setPassenger({ ...passenger, age: e.target.value })}
              className="rounded-lg border border-buddy-border bg-buddy-card px-2.5 py-1.5 text-white"
            />
            <select
              value={passenger.gender}
              onChange={(e) => setPassenger({ ...passenger, gender: e.target.value })}
              className="rounded-lg border border-buddy-border bg-buddy-card px-2.5 py-1.5 text-white"
            >
              <option value="M">Male</option>
              <option value="F">Female</option>
              <option value="O">Other</option>
            </select>
            <select
              value={passenger.berth_preference}
              onChange={(e) => setPassenger({ ...passenger, berth_preference: e.target.value })}
              className="rounded-lg border border-buddy-border bg-buddy-card px-2.5 py-1.5 text-white"
            >
              <option value="Lower">Lower Berth</option>
              <option value="Middle">Middle Berth</option>
              <option value="Upper">Upper Berth</option>
              <option value="Side Lower">Side Lower</option>
            </select>
          </div>
          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-3.5 py-1.5 font-semibold text-white hover:bg-sky-400"
          >
            {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Continue to Summary
          </button>
        </form>
      )}

      {/* Booking Summary & Level-3 Confirmation */}
      {summary && task.task_status === "waiting_for_confirmation" && (
        <div className="mt-4 space-y-3 rounded-xl border border-amber-500/40 bg-amber-500/5 p-3">
          <div className="flex items-center gap-2 font-semibold text-amber-300">
            <ShieldAlert className="h-4 w-4" />
            Everything looks ready. Would you like me to proceed with this booking?
          </div>
          <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-300 sm:grid-cols-3">
            <div>Train: {summary.train_number} {summary.train_name}</div>
            <div>Class: {summary.travel_class}</div>
            <div>Date: {summary.travel_date}</div>
            <div>Route: {summary.origin} → {summary.destination}</div>
            <div>Total Fare: {summary.total_fare ? `₹${summary.total_fare}` : "Provider calculated"}</div>
            <div>Provider: {summary.booking_provider}</div>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={handleConfirm}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-1.5 font-semibold text-white hover:bg-emerald-400"
            >
              {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Confirm Booking &amp; Authorize Payment
            </button>
          </div>
        </div>
      )}

      {/* Verification Result */}
      {verification && (
        <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-emerald-200">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          <span>
            Status: <strong className="uppercase">{verification.status}</strong>
            {verification.pnr ? ` • PNR: ${verification.pnr}` : ""}
          </span>
        </div>
      )}
    </div>
  );
}
