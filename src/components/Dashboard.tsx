"use client";
import { useState } from "react";
import { Brand, Theme, Icon, Modal, Button } from "./ui";
import {
  Grid2X2,
  List,
  Copy,
  Pencil,
  Trash2,
  Plus,
  LogOut,
  Search,
} from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { templates } from "@/lib/templates";
import { type Project } from "@/lib/model";
import { change, create, logout } from "@/server/actions";
import { motion } from "motion/react";
import { SiteView } from "./Site";
export default function Dashboard({ items }: { items: Project[] }) {
  const [query, search] = useState(""),
    [list, toggle] = useState(false),
    [dialog, set] = useState(""),
    [current, pick] = useState<Project>(),
    [index, select] = useState(0);
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(z.object({ name: z.string().trim().min(1).max(70) })),
    defaultValues: { name: "" },
  });
  function open(mode: string, p?: Project) {
    pick(p);
    reset({
      name: p
        ? p.name + (mode === "Duplicate" ? " copy" : "")
        : "Untitled project",
    });
    set(mode);
    select(0);
  }
  const matches = items.filter((p) =>
    p.name.toLowerCase().includes(query.toLowerCase()),
  );
  return (
    <>
      <header className="toolbar">
        <Brand />
        <div className="grow" />
        <Theme />
        <form action={logout}>
          <button>
            <LogOut />
            Sign out
          </button>
        </form>
      </header>
      <main className="dashboard stack">
        <div className="row">
          <h1 className="grow">Projects</h1>
          <Button onClick={() => open("New project")}>
            <Plus />
            New project
          </Button>
        </div>
        <div className="row">
          <Search />
          <input
            aria-label="Search"
            placeholder="Search projects"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
          <div className="grow" />
          <Icon label="Grid" aria-pressed={!list} onClick={() => toggle(false)}>
            <Grid2X2 />
          </Icon>
          <Icon label="List" aria-pressed={list} onClick={() => toggle(true)}>
            <List />
          </Icon>
        </div>
        {!matches.length && (
          <p>
            {query
              ? "No matching projects."
              : "Create your first project from a template or blank canvas."}
          </p>
        )}
        <div className={list ? "stack" : "gallery"}>
          {matches.map((p) => (
            <motion.article
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="card"
              key={p.id}
            >
              <a href={"/editor/" + p.id}>
                {!list && (
                  <div className="thumbnail" inert>
                    <SiteView nodes={p.pages[0].nodes} />
                  </div>
                )}
                <h2>{p.name}</h2>
              </a>
              <div className="row">
                <span className="grow">
                  {p.published_at ? "Published" : "Draft"}
                </span>
                <Icon label="Rename" onClick={() => open("Rename", p)}>
                  <Pencil />
                </Icon>
                <Icon label="Duplicate" onClick={() => open("Duplicate", p)}>
                  <Copy />
                </Icon>
                <Icon label="Delete" onClick={() => open("Delete", p)}>
                  <Trash2 />
                </Icon>
              </div>
            </motion.article>
          ))}
        </div>
      </main>
      {dialog && (
        <Modal title={dialog} close={() => set("")}>
          <form
            className="stack"
            onSubmit={handleSubmit(async ({ name }) => {
              try {
                if (!current || dialog === "Duplicate") {
                  location.assign(
                    "/editor/" + (await create(name, index, current?.id)),
                  );
                  return;
                }
                const result = await change(
                  current.id,
                  current.revision,
                  dialog === "Delete" ? "delete" : "rename",
                  name,
                );
                if (result.error) throw Error(result.error);
                location.reload();
              } catch {
                setError("root", {
                  message: "Operation failed. Reload and retry.",
                });
              }
            })}
          >
            {dialog === "Delete" ? (
              <p>Delete {current?.name} and its publications permanently?</p>
            ) : (
              <label>
                Project name
                <input {...register("name")} />
              </label>
            )}
            {!current && (
              <div className="choices">
                {templates.map((t, i) => (
                  <button
                    key={t}
                    type="button"
                    aria-pressed={index === i}
                    onClick={() => select(i)}
                  >
                    {t}
                  </button>
                ))}
              </div>
            )}
            <span role="alert">
              {errors.name?.message || errors.root?.message}
            </span>
            <Button disabled={isSubmitting}>
              {dialog === "New project" ? "Create project" : dialog}
            </Button>
          </form>
        </Modal>
      )}
    </>
  );
}
