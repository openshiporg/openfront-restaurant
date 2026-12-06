"use client"

import { isDeliveryConfigured } from "@/features/lib/delivery-zones"
import { CircleCheck, Loader2, ShoppingBag, Truck, User } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useState } from "react"
import { submitCheckoutContact } from "@/features/storefront/lib/data/cart"
import { signInAtCheckout, signUpAtCheckout } from "@/features/storefront/lib/data/user"
import { cn } from "@/lib/utils"
import { formatCurrency } from "@/features/storefront/lib/currency"
import { calculateRestaurantTotals } from "@/features/lib/restaurant-order-pricing"

type ContactMode = "guest" | "signin" | "signup"

const CONTACT_MODES: { value: ContactMode; label: string }[] = [
  { value: "guest", label: "Guest" },
  { value: "signin", label: "Sign in" },
  { value: "signup", label: "Create account" },
]

const SUBMIT_LABEL: Record<ContactMode, string> = {
  guest: "Continue",
  signin: "Sign in and continue",
  signup: "Create account and continue",
}

function detailsFromUser(user: any) {
  return {
    firstName: user?.firstName || user?.name?.split(" ")[0] || "",
    lastName: user?.lastName || user?.name?.split(" ").slice(1).join(" ") || "",
    email: user?.email || "",
    phone: user?.phone || "",
  }
}

const Contact = ({
  cart,
  customer,
  storeSettings,
}: {
  cart: any
  customer: any
  storeSettings: any
}) => {
  // Signing in or creating an account happens on this page, so the fresh customer is kept here
  // until the page data catches up.
  const [signedInUser, setSignedInUser] = useState<any>(null)
  const user = customer || signedInUser
  const [mode, setMode] = useState<ContactMode>("guest")
  const [password, setPassword] = useState("")
  const [notice, setNotice] = useState<string | null>(null)
  const activeMode: ContactMode = user ? "guest" : mode
  const deliveryEnabled = isDeliveryConfigured(storeSettings)
  const searchParams = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()

  const currentStep = searchParams?.get("step") || "contact"
  const isOpen = currentStep === "contact"

  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [orderType, setOrderType] = useState(
    cart?.orderType === "delivery" && !deliveryEnabled ? "pickup" : cart?.orderType || "pickup"
  )
  const [customerInfo, setCustomerInfo] = useState({
    firstName:
      user?.firstName || user?.name?.split(" ")[0] || cart?.customerName?.split(" ")[0] || "",
    lastName:
      user?.lastName ||
      user?.name?.split(" ").slice(1).join(" ") ||
      cart?.customerName?.split(" ").slice(1).join(" ") ||
      "",
    email: user?.email || cart?.email || "",
    phone: user?.phone || cart?.customerPhone || "",
  })

  const isComplete = customerInfo.firstName && customerInfo.lastName && customerInfo.email && customerInfo.phone
  const canSubmit =
    activeMode === "signin"
      ? Boolean(customerInfo.email && password)
      : activeMode === "signup"
        ? Boolean(isComplete && password)
        : Boolean(isComplete)

  const changeMode = (next: ContactMode) => {
    setMode(next)
    setError(null)
    setNotice(null)
    setPassword("")
  }
  const currencyConfig = {
    currencyCode: storeSettings?.currencyCode || "USD",
    locale: storeSettings?.locale || "en-US",
  }
  const deliveryPricing = calculateRestaurantTotals({
    subtotal: Number(cart?.subtotal || 0),
    orderType,
    tipPercent: Number(cart?.tipPercent || 0),
    deliveryFee: storeSettings?.deliveryFee,
    deliveryMinimum: storeSettings?.deliveryMinimum,
    pickupDiscountPercent: Number(storeSettings?.pickupDiscount || 0),
    taxRate: Number(storeSettings?.taxRate || 0),
    currencyCode: currencyConfig.currencyCode,
  })
  const deliveryMinimumNotMet = Boolean(deliveryPricing.deliveryMinimumNotMet)

  const handleEdit = () => {
    router.push(pathname + "?step=contact", { scroll: false })
  }

  const handleSubmit = async () => {
    if (!canSubmit || isLoading) return
    setIsLoading(true)
    setError(null)
    setNotice(null)

    try {
      if (orderType === "delivery" && deliveryMinimumNotMet) {
        setError(
          `Delivery requires a minimum subtotal of ${formatCurrency(storeSettings?.deliveryMinimum || 0, currencyConfig, {
            inputIsCents: false,
          })}. Add ${formatCurrency(deliveryPricing.deliveryMinimumShortfall, currencyConfig)} more or switch to pickup.`
        )
        setIsLoading(false)
        return
      }

      let details = customerInfo

      if (activeMode === "signin") {
        const auth = await signInAtCheckout({ email: customerInfo.email, password })
        if (!auth.success) {
          setError(auth.error || "We could not sign you in. Please try again.")
          return
        }
        const saved = detailsFromUser(auth.user)
        details = {
          firstName: saved.firstName || customerInfo.firstName,
          lastName: saved.lastName || customerInfo.lastName,
          email: saved.email || customerInfo.email,
          phone: saved.phone || customerInfo.phone,
        }
        setSignedInUser(auth.user)
        setCustomerInfo(details)
        setPassword("")
        if (!details.firstName || !details.lastName || !details.email || !details.phone) {
          setNotice("You are signed in. Add the missing details to continue.")
          return
        }
      } else if (activeMode === "signup") {
        const auth = await signUpAtCheckout({
          email: customerInfo.email,
          password,
          name: `${customerInfo.firstName} ${customerInfo.lastName}`.trim(),
          phone: customerInfo.phone,
        })
        if (!auth.success) {
          setError(auth.error || "We could not create your account. Please try again.")
          return
        }
        setSignedInUser(auth.user)
        setPassword("")
      }

      const result = await submitCheckoutContact({
        email: details.email,
        customerName: `${details.firstName} ${details.lastName}`,
        customerPhone: details.phone,
        orderType,
      })

      if (!result.success) {
        setError(result.message || "Could not proceed. Please try again.")
        return
      }

      router.push(pathname + "?step=delivery", { scroll: false })
    } catch (err: any) {
      setError(err.message || "An error occurred")
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div>
      <div className="mb-5 flex flex-row items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-muted">
            <User className="h-4 w-4 text-foreground" />
          </div>
          <h2
            className={cn("font-serif text-xl font-bold tracking-tight", {
              "text-muted-foreground": !isOpen && !isComplete,
            })}
          >
            Contact
          </h2>
          {!isOpen && isComplete ? <CircleCheck className="h-4 w-4 text-green-600" /> : null}
        </div>
        {!isOpen && isComplete ? (
          <Button
            onClick={handleEdit}
            data-testid="edit-contact-button"
            variant="ghost"
            size="sm"
            className="text-sm font-medium text-muted-foreground hover:text-foreground"
          >
            Edit
          </Button>
        ) : null}
      </div>

      {isOpen ? (
        <form
          className="space-y-6"
          noValidate
          onSubmit={(event) => {
            event.preventDefault()
            void handleSubmit()
          }}
        >
          <div className="space-y-3">
            <div className="text-sm font-medium text-primary">Order type</div>
            <RadioGroup
              value={orderType}
              onValueChange={(val) => setOrderType(val)}
              className={deliveryEnabled ? "grid grid-cols-1 gap-3 sm:grid-cols-2" : "grid grid-cols-1 gap-3"}
            >
              <div>
                <RadioGroupItem value="pickup" id="order-pickup" className="peer sr-only" />
                <Label
                  htmlFor="order-pickup"
                  className="flex cursor-pointer flex-col gap-1.5 rounded-xl border border-border bg-white p-4 transition-colors hover:border-leaf/40 peer-data-[state=checked]:border-leaf peer-data-[state=checked]:bg-mint"
                >
                  <div className="flex items-center gap-2 text-foreground">
                    <ShoppingBag className="size-4" />
                    <span className="text-base font-medium">Pickup</span>
                  </div>
                  <div className="space-y-1 text-sm text-muted-foreground">
                    <span className="block">Free</span>
                    <span className="block">Minimum {formatCurrency(0, currencyConfig, { inputIsCents: false })}</span>
                  </div>
                </Label>
              </div>

              {deliveryEnabled ? (
                <div>
                  <RadioGroupItem value="delivery" id="order-delivery" className="peer sr-only" />
                  <Label
                    htmlFor="order-delivery"
                    className="flex cursor-pointer flex-col gap-1.5 rounded-xl border border-border bg-white p-4 transition-colors hover:border-leaf/40 peer-data-[state=checked]:border-leaf peer-data-[state=checked]:bg-mint"
                  >
                    <div className="flex items-center gap-2 text-foreground">
                      <Truck className="size-4" />
                      <span className="text-base font-medium">Delivery</span>
                    </div>
                    <div className="space-y-1 text-sm text-muted-foreground">
                      <p>{formatCurrency(storeSettings?.deliveryFee || 0, currencyConfig, { inputIsCents: false })}</p>
                      <p>Minimum {formatCurrency(storeSettings?.deliveryMinimum || 0, currencyConfig, { inputIsCents: false })}</p>
                    </div>
                  </Label>
                </div>
              ) : null}
            </RadioGroup>

            {orderType === "delivery" && deliveryMinimumNotMet ? (
              <p className="text-sm font-medium text-amber-700">
                Add {formatCurrency(deliveryPricing.deliveryMinimumShortfall, currencyConfig)} more for delivery, or switch to pickup.
              </p>
            ) : null}

            {!deliveryEnabled ? (
              <p className="text-sm text-muted-foreground">This restaurant is currently pickup only.</p>
            ) : null}
          </div>

          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
              <Label className="text-sm font-medium text-primary">Your details</Label>
              {!user ? (
                <div
                  role="group"
                  aria-label="How to check out"
                  className="inline-flex max-w-full rounded-full bg-muted p-1"
                  data-testid="contact-mode-toggle"
                >
                  {CONTACT_MODES.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={activeMode === option.value}
                      onClick={() => changeMode(option.value)}
                      disabled={isLoading}
                      data-testid={`contact-mode-${option.value}`}
                      className={cn(
                        "min-h-9 whitespace-nowrap rounded-full px-3 text-sm font-medium transition-colors",
                        activeMode === option.value
                          ? "bg-white text-foreground shadow-sm"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>

            {!user && activeMode === "signin" ? (
              <p className="text-sm text-muted-foreground">
                Sign in to use your saved details and addresses. Your order stays as it is.
              </p>
            ) : null}
            {!user && activeMode === "signup" ? (
              <p className="text-sm text-muted-foreground">
                Create an account to save your details and see this order later.
              </p>
            ) : null}
            {user?.email && signedInUser ? (
              <p className="text-sm text-muted-foreground" data-testid="signed-in-note">
                Signed in as {user.email}
              </p>
            ) : null}

            {activeMode !== "signin" ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Input
                  placeholder="First name"
                  aria-label="First name"
                  autoComplete="given-name"
                  value={customerInfo.firstName}
                  onChange={(e) => setCustomerInfo((prev) => ({ ...prev, firstName: e.target.value }))}
                  required
                  data-testid="first-name-input"
                  className="h-11 border-border bg-background"
                />
                <Input
                  placeholder="Last name"
                  aria-label="Last name"
                  autoComplete="family-name"
                  value={customerInfo.lastName}
                  onChange={(e) => setCustomerInfo((prev) => ({ ...prev, lastName: e.target.value }))}
                  required
                  data-testid="last-name-input"
                  className="h-11 border-border bg-background"
                />
              </div>
            ) : null}
            <Input
              type="email"
              placeholder="Email"
              aria-label="Email"
              autoComplete={activeMode === "signin" ? "username" : "email"}
              value={customerInfo.email}
              onChange={(e) => setCustomerInfo((prev) => ({ ...prev, email: e.target.value }))}
              required
              data-testid="email-input"
              className="h-11 border-border bg-background"
            />
            {activeMode !== "signin" ? (
              <Input
                type="tel"
                placeholder="Phone"
                aria-label="Phone"
                autoComplete="tel"
                value={customerInfo.phone}
                onChange={(e) => setCustomerInfo((prev) => ({ ...prev, phone: e.target.value }))}
                required
                data-testid="phone-input"
                className="h-11 border-border bg-background"
              />
            ) : null}
            {activeMode !== "guest" ? (
              <Input
                type="password"
                placeholder={activeMode === "signup" ? "Password (at least 8 characters)" : "Password"}
                aria-label="Password"
                autoComplete={activeMode === "signup" ? "new-password" : "current-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                data-testid="password-input"
                className="h-11 border-border bg-background"
              />
            ) : null}
          </div>

          {notice ? (
            <div className="border border-border bg-muted p-3 text-sm leading-6 text-foreground" role="status" data-testid="contact-notice">
              {notice}
            </div>
          ) : null}

          {error ? (
            <div className="border border-destructive/30 bg-destructive/10 p-3 text-sm leading-6 text-destructive" role="alert" data-testid="contact-error">
              {error}
            </div>
          ) : null}

          <Button
            size="lg"
            type="submit"
            disabled={!canSubmit || isLoading || (orderType === "delivery" && deliveryMinimumNotMet)}
            data-testid="submit-contact-button"
            variant="ghost"
            className="h-12 w-full rounded-full bg-primary px-6 text-sm font-medium text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
          >
            {isLoading ? <Loader2 className="mr-2 size-4 animate-spin" /> : null}
            {SUBMIT_LABEL[activeMode]}
          </Button>
        </form>
      ) : isComplete ? (
        <div className="space-y-4 pl-11" data-testid="contact-summary">
          <div>
            <p className="mb-1 text-[0.95rem] font-semibold text-ink-soft">
              Contact
            </p>
            <p className="text-sm text-foreground">
              {customerInfo.firstName} {customerInfo.lastName}
            </p>
            <p className="text-sm text-muted-foreground">{customerInfo.email}</p>
            <p className="text-sm text-muted-foreground">{customerInfo.phone}</p>
          </div>
          <div data-testid="order-type-summary">
            <p className="mb-1 text-[0.95rem] font-semibold text-ink-soft">
              Order Type
            </p>
            <p className="text-sm capitalize text-foreground">{orderType}</p>
          </div>
        </div>
      ) : null}
    </div>
  )
}

export default Contact
