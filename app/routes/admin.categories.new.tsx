import type { ActionFunctionArgs, LoaderFunctionArgs } from "react-router";
import { redirect } from "react-router";
import { Form, useActionData } from "react-router";

import { requireAdmin } from "~/services/auth.server";
import { getCategory } from "~/models/category.server";
import { db } from "~/db/client";
import { categories, categoryEmails, categorySlacks } from "~/db/schema";
import FormActions from "~/components/form-actions";
import Button from "~/components/button";
import { useState } from "react";
import { EmojiButton } from "~/components/emoji-reaction";
import EmojiPicker from "~/components/emoji-picker";
import HelpText from "~/components/help-text";
import { isEmoji } from "~/lib/emoji";

const DEFAULT_EMOJIS = ["❤️"];
const DEFAULT_COLOR = "#6C5FC7";

function slugify(name: string) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export async function loader({ request }: LoaderFunctionArgs) {
  await requireAdmin(request);

  return null;
}

export async function action({ request }: ActionFunctionArgs) {
  await requireAdmin(request);
  const formData = await request.formData();
  const name = formData.get("name");
  const slug = formData.get("slug");
  const description = formData.get("description");
  const colorHex = formData.get("colorHex");
  const restricted = !!formData.get("restricted");
  const allowComments = !!formData.get("allowComments");
  const defaultEmojis = formData.getAll("defaultEmojis") as string[];
  const slackWebhookUrl = formData.get("slack.webhookUrl");
  const emailTo = formData.get("email.to");

  if (typeof name !== "string" || name.length === 0) {
    return Response.json({ errors: { name: "Name is required" } }, { status: 400 });
  }

  if (typeof slug !== "string" || slug.length === 0) {
    return Response.json({ errors: { slug: "Slug is required" } }, { status: 400 });
  }

  if (await getCategory({ slug })) {
    return Response.json(
      { errors: { slug: "Another category already uses this slug" } },
      { status: 400 },
    );
  }

  // TODO: validate
  if (typeof colorHex !== "string" || colorHex.length === 0) {
    return Response.json({ errors: { colorHex: "Color is required" } }, { status: 400 });
  }

  if (defaultEmojis.find((v) => !isEmoji(v))) {
    return Response.json(
      {
        errors: {
          defaultEmojis: "An invalid reaction was provided. All values must be emoji",
        },
      },
      { status: 400 },
    );
  }

  await db.transaction(async (tx) => {
    const [category] = await tx
      .insert(categories)
      .values({
        name,
        slug,
        description: typeof description === "string" && description ? description : null,
        colorHex,
        restricted,
        allowComments,
        defaultEmojis: defaultEmojis as string[],
      })
      .returning();

    if (slackWebhookUrl && typeof slackWebhookUrl === "string") {
      await tx
        .insert(categorySlacks)
        .values({ categoryId: category.id, webhookUrl: slackWebhookUrl });
    }

    if (emailTo && typeof emailTo === "string") {
      await tx.insert(categoryEmails).values({ categoryId: category.id, to: emailTo });
    }
  });

  return redirect("/admin/categories");
}

export default function Index() {
  const actionData = useActionData() as { errors?: Record<string, any> } | undefined;
  const errors = actionData?.errors;
  const [currentEmojiList, setCurrentEmojiList] = useState(DEFAULT_EMOJIS);
  const [slug, setSlug] = useState("");
  const [slugEdited, setSlugEdited] = useState(false);

  return (
    <Form
      method="post"
      encType="multipart/form-data"
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 8,
        width: "100%",
      }}
      className="p-4"
    >
      <h1>Create Category</h1>
      <div>
        <label>
          <span>Name</span>
          <input
            type="text"
            name="name"
            required
            placeholder="e.g. Shipped"
            autoFocus
            onChange={(e) => {
              if (!slugEdited) setSlug(slugify(e.target.value));
            }}
            aria-invalid={errors?.name ? true : undefined}
            aria-errormessage={errors?.name ? "name-error" : undefined}
          />
        </label>
        {errors?.name && (
          <div className="pt-1 text-red-700" id="name-error">
            {errors.name}
          </div>
        )}
      </div>
      <div>
        <label>
          <span>Slug</span>
          <input
            type="text"
            name="slug"
            required
            placeholder="e.g. shipped"
            value={slug}
            onChange={(e) => {
              setSlug(e.target.value);
              setSlugEdited(true);
            }}
            aria-invalid={errors?.slug ? true : undefined}
            aria-errormessage={errors?.slug ? "slug-error" : undefined}
          />
        </label>
        {errors?.slug && (
          <div className="pt-1 text-red-700" id="slug-error">
            {errors.slug}
          </div>
        )}
      </div>
      <div>
        <label>
          <span>Description</span>
          <input
            type="text"
            name="description"
            placeholder="e.g. Clever and quirky updates about things we've delivered."
          />
        </label>
        <HelpText>Shown at the top of the category page.</HelpText>
      </div>
      <div>
        <label>
          <span>Color</span>
          <input
            type="color"
            className="h-10 w-20 cursor-pointer"
            style={{ padding: 4 }}
            name="colorHex"
            required
            defaultValue={DEFAULT_COLOR}
            aria-invalid={errors?.colorHex ? true : undefined}
            aria-errormessage={errors?.colorHex ? "colorHex-error" : undefined}
          />
        </label>
        {errors?.colorHex && (
          <div className="pt-1 text-red-700" id="colorHex-error">
            {errors.colorHex}
          </div>
        )}
      </div>

      <div>
        <label className="field-inline">
          <input type="checkbox" name="restricted" />
          Restrict posting to this category
        </label>
        <HelpText>
          Only people allowed to post in restricted categories can post here. Admins set that on
          each person&apos;s profile. Everyone can still read the posts.
        </HelpText>
      </div>

      <div>
        <label className="field-inline">
          <input type="checkbox" name="allowComments" defaultChecked />
          Allow comments on posts in this category
        </label>
      </div>

      <div>
        <label style={{ marginBottom: 10 }}>
          <span style={{ marginBottom: 0 }}>Default Reactions</span>
          <HelpText>A default list of emojis to show for reactions.</HelpText>
        </label>

        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "5px",
            marginBottom: 10,
          }}
        >
          {currentEmojiList.map((emoji) => {
            return (
              <EmojiButton
                key={emoji}
                onClick={(e) => {
                  e.preventDefault();
                  setCurrentEmojiList(currentEmojiList.filter((v) => v !== emoji));
                }}
              >
                <input type="hidden" name="defaultEmojis" value={emoji} />
                {emoji}
              </EmojiButton>
            );
          })}
        </div>
        <EmojiPicker
          onEmojiSelect={(e, emoji) => {
            setCurrentEmojiList([...currentEmojiList, emoji]);
          }}
        />
      </div>

      <h2>Post Notifications</h2>
      <HelpText>
        When a post here is published with announcements, it&apos;s sent to this Slack channel and
        email address.
      </HelpText>

      <div>
        <label>
          <span>Slack Webhook URL</span>
          <input
            type="text"
            name="slack.webhookUrl"
            placeholder="e.g. https://hooks.slack.com/services/T00000000/B00000000/XXXXXXXXXXXXXXXXXXXXXXXX"
            aria-invalid={errors?.slackConfig?.webhookUrl ? true : undefined}
            aria-errormessage={
              errors?.slackConfig?.webhookUrl ? "slack-webhook-url-error" : undefined
            }
          />
        </label>
        {errors?.slackConfig?.webhookUrl && (
          <div className="pt-1 text-red-700" id="slack-webhook-url-error">
            {errors.slackConfig?.webhookUrl}
          </div>
        )}
      </div>

      <div>
        <label>
          <span>Email</span>
          <input
            type="text"
            name="email.to"
            placeholder="e.g. my-notifications@example.company"
            aria-invalid={errors?.emailConfig?.to ? true : undefined}
            aria-errormessage={errors?.emailConfig?.to ? "email-to-error" : undefined}
          />
        </label>
        {errors?.emailConfig?.to && (
          <div className="pt-1 text-red-700" id="email-to-error">
            {errors.emailConfig?.to}
          </div>
        )}
      </div>
      <FormActions>
        <Button type="submit" mode="primary">
          Save Changes
        </Button>
      </FormActions>
    </Form>
  );
}
